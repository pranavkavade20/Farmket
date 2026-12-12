import logging
from rest_framework import filters, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from drf_spectacular.utils import extend_schema, OpenApiResponse

from .models import AdminAuditLog, BuyerProfile, FarmerProfile, SavedFarmer
from .permissions import (
    IsAdminUser,
    IsBuyer,
    IsFarmer,
    IsOwnerOrAdmin,
    IsProfileOwnerOrAdminOrReadOnly,
    is_admin_user,
)
from .serializers import (
    AdminAuditLogSerializer,
    AdminUserSerializer,
    BuyerProfileSerializer,
    ChangeEmailSerializer,
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    DeleteAccountSerializer,
    FarmerProfileSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ReactivateUserActionSerializer,
    RegisterSerializer,
    RejectFarmerActionSerializer,
    ResendVerificationSerializer,
    SuspendUserActionSerializer,
    UserSerializer,
    UserUpdateSerializer,
    VerifyEmailChangeSerializer,
    VerifyEmailSerializer,
    VerifyFarmerActionSerializer,
)
from .services import (
    GovernanceService,
    email_service,
    record_password_history,
    check_password_reuse,
    invalidate_user_sessions,
    get_tokens_for_user,
)
from .tokens import (
    generate_security_token,
    validate_security_token,
    consume_security_token,
)
from .throttling import (
    AuthRateThrottle,
    PasswordResetRateThrottle,
    EmailVerificationRateThrottle,
    UserSecurityActionThrottle,
)

logger = logging.getLogger(__name__)
User = get_user_model()


def _get_client_ip(request) -> str | None:
    """Extract client IP address considering proxy headers."""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


# ── Core Authentication Views ──────────────────────────────────────────────────

class LoginView(TokenObtainPairView):
    """
    POST /api/accounts/login/
    Authenticates user and returns JWT access + refresh tokens and user profile.
    """
    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = [AuthRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="User Login",
        description="Authenticate with email and password. Returns access and refresh JWT tokens and user profile.",
        responses={
            200: CustomTokenObtainPairSerializer,
            401: OpenApiResponse(description="Invalid credentials"),
            403: OpenApiResponse(description="Role not supported on requesting client platform"),
        },
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class RegisterView(APIView):
    """
    POST /api/accounts/register/
    Registers a new user, sends email verification token, and returns auth tokens.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="User Registration",
        description="Register a new buyer or farmer account. Sends verification email asynchronously.",
        request=RegisterSerializer,
        responses={201: OpenApiResponse(description="Registration successful"), 400: OpenApiResponse(description="Validation error")},
    )
    def post(self, request):
        serializer = RegisterSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            user = serializer.save()
            tokens = get_tokens_for_user(user)
            update_last_login(None, user)

            # Generate and send email verification token
            try:
                raw_token = generate_security_token(
                    user=user,
                    token_type='email_verification',
                    ip_address=_get_client_ip(request),
                    user_agent=request.META.get('HTTP_USER_AGENT', ''),
                )
                email_service.send_verification_email(user, raw_token)
            except Exception as e:
                logger.error(f"Failed to dispatch verification email on registration for {user.email}: {e}")

            user_data = UserSerializer(user, context={'request': request}).data
            return Response(
                {
                    'user': user_data,
                    'access': tokens['access'],
                    'refresh': tokens['refresh'],
                    # Compatibility aliases
                    'token': tokens['access'],
                    'refresh_token': tokens['refresh'],
                    'message': 'Registration successful. A verification link has been sent to your email.',
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LogoutView(APIView):
    """
    POST /api/accounts/logout/
    Blacklists the caller's current refresh token.
    """
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        tags=['Authentication'],
        summary="Logout Current Session",
        description="Blacklist the caller's refresh token.",
        responses={200: OpenApiResponse(description="Logged out"), 400: OpenApiResponse(description="Invalid token")},
    )
    def post(self, request):
        push_token = (request.data.get('push_token') or request.data.get('device_token') or '').strip()
        if push_token:
            from notifications.models import PushDeviceToken

            # Deactivate caller's own device token independently of refresh token blacklisting
            PushDeviceToken.objects.filter(
                user=request.user,
                token=push_token,
                is_active=True,
            ).update(is_active=False, last_error='user_logout')

        refresh_token = request.data.get('refresh_token') or request.data.get('refresh')
        if not refresh_token:
            return Response({'detail': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response({'detail': 'Successfully logged out.'}, status=status.HTTP_200_OK)
        except Exception:
            return Response({'detail': 'Invalid or already expired token.'}, status=status.HTTP_400_BAD_REQUEST)


class LogoutAllView(APIView):
    """
    POST /api/accounts/logout-all/
    Invalidates all active sessions across all devices for the current user.
    """
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        tags=['Authentication'],
        summary="Logout All Devices",
        description="Revoke all active sessions and access tokens across all devices for the user.",
        responses={200: OpenApiResponse(description="Logged out of all devices")},
    )
    def post(self, request):
        blacklisted_count = invalidate_user_sessions(request.user)
        logger.info(f"User {request.user.email} logged out of all devices ({blacklisted_count} tokens blacklisted).")
        return Response(
            {'detail': 'Successfully logged out from all devices. All previous tokens have been revoked.'},
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    """
    GET  /api/accounts/me/  -> return current user profile
    PATCH /api/accounts/me/ -> update profile information
    """
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['Authentication'], summary="Get Current User Profile")
    def get(self, request):
        serializer = UserSerializer(request.user, context={'request': request})
        return Response(serializer.data)

    @extend_schema(tags=['Authentication'], summary="Update User Profile", request=UserUpdateSerializer)
    def patch(self, request):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(UserSerializer(request.user, context={'request': request}).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ── Password Management Views ──────────────────────────────────────────────────

class ChangePasswordView(APIView):
    """
    POST /api/accounts/change-password/
    Change password for authenticated user with password history enforcement.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [UserSecurityActionThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Change Password",
        description="Change password for authenticated user. Enforces password complexity, checks history to prevent reuse, and invalidates other active sessions.",
        request=ChangePasswordSerializer,
        responses={200: OpenApiResponse(description="Password changed"), 400: OpenApiResponse(description="Validation error")},
    )
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        new_password = serializer.validated_data['new_password']
        user = request.user

        with transaction.atomic():
            user.set_password(new_password)
            user.save()
            record_password_history(user, new_password)
            # Invalidate all prior sessions/tokens across other devices
            invalidate_user_sessions(user)
            # Generate clean new tokens for the current session
            tokens = get_tokens_for_user(user)

        return Response(
            {
                'detail': 'Password changed successfully. Other device sessions have been signed out.',
                'access': tokens['access'],
                'refresh': tokens['refresh'],
                'token': tokens['access'],
                'refresh_token': tokens['refresh'],
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetRequestView(APIView):
    """
    POST /api/accounts/password-reset/
    Request password reset email. Anti-enumeration safe: always returns 200.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Request Password Reset",
        description="Send password reset link to user email if account exists. Anti-enumeration safe.",
        request=PasswordResetRequestSerializer,
        responses={200: OpenApiResponse(description="Request processed")},
    )
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user:
            try:
                raw_token = generate_security_token(
                    user=user,
                    token_type='password_reset',
                    ip_address=_get_client_ip(request),
                    user_agent=request.META.get('HTTP_USER_AGENT', ''),
                )
                email_service.send_password_reset_email(user, raw_token)
            except Exception as exc:
                logger.error(f"Failed to generate/send password reset email for {email}: {exc}")

        # Uniform response prevents email/account enumeration
        return Response(
            {'detail': 'If an account exists with this email, a password reset link has been sent.'},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    """
    POST /api/accounts/password-reset-confirm/
    Confirms password reset using single-use security token and sets new password.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Confirm Password Reset",
        description="Reset password using single-use cryptographically hashed token. Revokes all existing sessions upon completion.",
        request=PasswordResetConfirmSerializer,
        responses={200: OpenApiResponse(description="Password reset successful"), 400: OpenApiResponse(description="Invalid or expired token")},
    )
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        raw_token = serializer.validated_data['token']
        new_password = serializer.validated_data['new_password']

        security_token = validate_security_token(raw_token, 'password_reset')
        if not security_token:
            return Response(
                {'detail': 'Invalid or expired password reset link. Please request a new one.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = security_token.user

        # Prevent password reuse
        if check_password_reuse(user, new_password):
            return Response(
                {'new_password': ['You cannot reuse your current password or any of your last 5 passwords.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            if not consume_security_token(security_token):
                return Response(
                    {'detail': 'Reset link has already been used or expired.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.set_password(new_password)
            user.save()
            record_password_history(user, new_password)
            # Invalidate all prior tokens/sessions
            invalidate_user_sessions(user)

        logger.info(f"Password reset completed for user {user.email}.")
        return Response(
            {'detail': 'Password reset successful. You can now log in with your new password.'},
            status=status.HTTP_200_OK,
        )


# ── Email Verification & Email Change Views ────────────────────────────────────

class VerifyEmailView(APIView):
    """
    POST /api/accounts/verify-email/
    Verifies user email using single-use security token.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Verify Email Address",
        description="Verifies user's email address using single-use token.",
        request=VerifyEmailSerializer,
        responses={200: OpenApiResponse(description="Email verified"), 400: OpenApiResponse(description="Invalid token")},
    )
    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        raw_token = serializer.validated_data['token']
        security_token = validate_security_token(raw_token, 'email_verification')

        if not security_token:
            return Response(
                {'detail': 'Invalid or expired verification link. Please request a new one.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = security_token.user
        with transaction.atomic():
            if not consume_security_token(security_token):
                return Response(
                    {'detail': 'Verification link has already been used or expired.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.is_verified = True
            user.save(update_fields=['is_verified'])

        logger.info(f"Email verified for user {user.email}.")
        return Response(
            {'detail': 'Your email address has been verified successfully!'},
            status=status.HTTP_200_OK,
        )


class ResendVerificationView(APIView):
    """
    POST /api/accounts/resend-verification/
    Resends email verification link. Anti-enumeration safe.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [EmailVerificationRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Resend Email Verification",
        description="Resend account email verification link. Anti-enumeration safe.",
        request=ResendVerificationSerializer,
        responses={200: OpenApiResponse(description="Request processed")},
    )
    def post(self, request):
        serializer = ResendVerificationSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user and not user.is_verified:
            try:
                raw_token = generate_security_token(
                    user=user,
                    token_type='email_verification',
                    ip_address=_get_client_ip(request),
                    user_agent=request.META.get('HTTP_USER_AGENT', ''),
                )
                email_service.send_verification_email(user, raw_token)
            except Exception as exc:
                logger.error(f"Failed to resend verification email for {email}: {exc}")

        return Response(
            {'detail': 'If an unverified account exists with this email, a verification link has been sent.'},
            status=status.HTTP_200_OK,
        )


class ChangeEmailView(APIView):
    """
    POST /api/accounts/change-email/
    Request changing email address. Requires current password verification and confirmation link.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [UserSecurityActionThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Request Email Change",
        description="Initiate change of email address. Requires current password. Sends confirmation token to new address.",
        request=ChangeEmailSerializer,
        responses={200: OpenApiResponse(description="Confirmation sent"), 400: OpenApiResponse(description="Validation error")},
    )
    def post(self, request):
        serializer = ChangeEmailSerializer(data=request.data, context={'request': request})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        new_email = serializer.validated_data['new_email']
        user = request.user

        try:
            raw_token = generate_security_token(
                user=user,
                token_type='email_change',
                new_email=new_email,
                ip_address=_get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', ''),
            )
            email_service.send_email_change_verification(user, new_email, raw_token)
        except Exception as exc:
            logger.error(f"Failed to dispatch email change token for user {user.id}: {exc}")
            return Response(
                {'detail': 'Failed to send confirmation email. Please try again later.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {'detail': f'A confirmation link has been sent to {new_email}. Please click it to complete the update.'},
            status=status.HTTP_200_OK,
        )


class VerifyEmailChangeView(APIView):
    """
    POST /api/accounts/verify-email-change/
    Confirms email address update using token sent to the new email.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Confirm Email Change",
        description="Confirm email change using token received at the new email address.",
        request=VerifyEmailChangeSerializer,
        responses={200: OpenApiResponse(description="Email changed successfully"), 400: OpenApiResponse(description="Invalid token")},
    )
    def post(self, request):
        serializer = VerifyEmailChangeSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        raw_token = serializer.validated_data['token']
        security_token = validate_security_token(raw_token, 'email_change')

        if not security_token or not security_token.new_email:
            return Response(
                {'detail': 'Invalid or expired confirmation link.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        new_email = security_token.new_email
        if User.objects.filter(email__iexact=new_email).exclude(id=security_token.user.id).exists():
            return Response(
                {'detail': 'This email address is already in use by another account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = security_token.user
        with transaction.atomic():
            if not consume_security_token(security_token):
                return Response(
                    {'detail': 'Confirmation link has already been used or expired.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.email = new_email
            user.is_verified = True
            user.save(update_fields=['email', 'is_verified'])
            # Invalidate all prior sessions on email change for security
            invalidate_user_sessions(user)

        logger.info(f"Email change completed for user ID {user.id}. New email: {new_email}")
        return Response(
            {'detail': 'Your email address has been successfully updated. Please log in with your new email.'},
            status=status.HTTP_200_OK,
        )


class DeleteAccountView(APIView):
    """
    POST /api/accounts/delete-account/
    Self-service account deletion/anonymization for Buyer and Farmer users.
    Preserves financial ledgers, orders, invoices, and immutable audit trails.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [UserSecurityActionThrottle]

    @extend_schema(
        tags=['Authentication'],
        summary="Delete Own Account",
        description="Anonymize PII, deactivate Buyer/Farmer account, revoke all sessions/tokens, while preserving orders/financial/audit history.",
        request=DeleteAccountSerializer,
        responses={
            200: OpenApiResponse(description="Account deleted"),
            400: OpenApiResponse(description="Invalid password or confirmation"),
            403: OpenApiResponse(description="Administrators cannot self-delete"),
            409: OpenApiResponse(description="Active orders/refunds block deletion"),
        },
    )
    def post(self, request):
        serializer = DeleteAccountSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = GovernanceService.self_delete_account(
            actor=request.user,
            password=serializer.validated_data['password'],
            confirmation=serializer.validated_data['confirmation'],
            reason=serializer.validated_data.get('reason', ''),
            request=request,
        )
        return Response(result, status=status.HTTP_200_OK)


# ── ViewSets and Profile Utilities ─────────────────────────────────────────────

class UserViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """
    Admin-only read & audited governance ViewSet (/api/accounts/users/).
    Generic POST/PUT/PATCH/DELETE mutations are disabled so account state changes
    must pass through GovernanceService + AdminAuditLog.
    """
    queryset = User.objects.select_related('farmer_profile').all()
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ['get', 'post', 'head', 'options']
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['username', 'email', 'first_name', 'last_name']
    ordering_fields = ['created_at', 'username', 'last_login', 'id']
    ordering = ['-created_at', '-id']

    def get_queryset(self):
        if not is_admin_user(self.request.user):
            return User.objects.none()

        qs = User.objects.select_related('farmer_profile').all()
        user_type = self.request.query_params.get('user_type', '').strip()
        if user_type:
            if user_type not in ('farmer', 'buyer', 'admin'):
                raise ValidationError({'user_type': 'Invalid user_type filter.'})
            qs = qs.filter(user_type=user_type)

        for bool_param in ('is_active', 'is_verified'):
            raw_val = self.request.query_params.get(bool_param, '').strip().lower()
            if raw_val:
                if raw_val not in ('true', 'false'):
                    raise ValidationError({bool_param: f'{bool_param} must be true or false.'})
                qs = qs.filter(**{bool_param: raw_val == 'true'})

        return qs

    @action(detail=True, methods=['post'])
    def suspend(self, request, pk=None):
        target = self.get_object()
        serializer = SuspendUserActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = GovernanceService.suspend_user(
                actor=request.user,
                target_user_id=target.id,
                reason=serializer.validated_data['reason'],
                request=request,
            )
        except LookupError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            {
                'user': AdminUserSerializer(result['user']).data,
                'audit_log_id': result['audit_log'].id,
                'sessions_revoked': result['sessions_revoked'],
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=['post'])
    def reactivate(self, request, pk=None):
        target = self.get_object()
        serializer = ReactivateUserActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = GovernanceService.reactivate_user(
                actor=request.user,
                target_user_id=target.id,
                reason=serializer.validated_data.get('reason', ''),
                request=request,
            )
        except LookupError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            {
                'user': AdminUserSerializer(result['user']).data,
                'audit_log_id': result['audit_log'].id,
            },
            status=status.HTTP_200_OK,
        )


class FarmerProfileViewSet(viewsets.ModelViewSet):
    queryset = FarmerProfile.objects.select_related('user', 'verified_by').all().order_by('id')
    serializer_class = FarmerProfileSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [permissions.IsAuthenticated(), IsFarmer()]
        if self.action in ['verification_queue', 'verify', 'reject_verification']:
            return [IsAdminUser()]
        if self.action in ['save_farmer', 'unsave_farmer', 'saved']:
            return [permissions.IsAuthenticated(), IsBuyer()]
        if self.action in ['update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsProfileOwnerOrAdminOrReadOnly()]
        return [permissions.IsAuthenticatedOrReadOnly()]

    def get_queryset(self):
        qs = super().get_queryset()
        user = getattr(self.request, 'user', None)

        if user and user.is_authenticated and user.user_type == 'buyer':
            qs = qs.annotate(
                _is_saved_by_user=Exists(
                    SavedFarmer.objects.filter(buyer=user, farmer_profile_id=OuterRef('pk'))
                )
            )

        if self.action != 'verification_queue' and not is_admin_user(user):
            if user and user.is_authenticated:
                qs = qs.filter(
                    (
                        Q(user__is_active=True)
                        & Q(user__deleted_at__isnull=True)
                        & Q(user__user_type='farmer')
                    )
                    | Q(user=user)
                )
            else:
                qs = qs.filter(
                    user__is_active=True,
                    user__deleted_at__isnull=True,
                    user__user_type='farmer',
                )

        user_id = self.request.query_params.get('user', '').strip()
        if user_id:
            try:
                qs = qs.filter(user_id=int(user_id))
            except (TypeError, ValueError):
                raise ValidationError({'user': 'user must be a valid integer ID.'})

        if self.action == 'list':
            search = self.request.query_params.get('search', '').strip()
            if search:
                qs = qs.filter(
                    Q(farm_name__icontains=search)
                    | Q(location__icontains=search)
                    | Q(user__username__icontains=search)
                    | Q(user__first_name__icontains=search)
                    | Q(user__last_name__icontains=search)
                )
            location_q = self.request.query_params.get('location', '').strip()
            if location_q:
                qs = qs.filter(location__icontains=location_q)
            organic_raw = self.request.query_params.get('organic_certified', '').strip().lower()
            if organic_raw:
                if organic_raw not in ('true', 'false'):
                    raise ValidationError({'organic_certified': 'organic_certified must be true or false.'})
                qs = qs.filter(organic_certified=(organic_raw == 'true'))
            verified_raw = self.request.query_params.get('verified_only', '').strip().lower()
            if verified_raw:
                if verified_raw not in ('true', 'false'):
                    raise ValidationError({'verified_only': 'verified_only must be true or false.'})
                if verified_raw == 'true':
                    qs = qs.filter(verification_status='verified')
                else:
                    qs = qs.exclude(verification_status='verified')
            ordering = self.request.query_params.get('ordering', '').strip()
            allowed_orderings = {
                'rating', '-rating',
                'total_sales', '-total_sales',
                'farm_name', '-farm_name',
                'id', '-id',
            }
            if ordering and ordering in allowed_orderings:
                qs = qs.order_by(ordering, 'id')
        return qs

    def perform_create(self, serializer):
        if FarmerProfile.objects.filter(user=self.request.user).exists():
            raise ValidationError({'detail': 'Farmer profile already exists for this user.'})
        serializer.save(user=self.request.user)

    @action(detail=False, methods=['get'], url_path='verification-queue', permission_classes=[IsAdminUser])
    def verification_queue(self, request):
        qs = self.get_queryset()
        status_filter = request.query_params.get('verification_status', '').strip()
        if status_filter:
            if status_filter not in ('pending', 'verified', 'rejected'):
                raise ValidationError({'verification_status': 'Invalid verification_status filter.'})
            qs = qs.filter(verification_status=status_filter)

        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(farm_name__icontains=search)
                | Q(location__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
            )

        qs = qs.order_by('-id')
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    def verify(self, request, pk=None):
        profile = self.get_object()
        serializer = VerifyFarmerActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = GovernanceService.verify_farmer(
                actor=request.user,
                farmer_profile_id=profile.id,
                notes=serializer.validated_data.get('notes', ''),
                request=request,
            )
        except LookupError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            self.get_serializer(result['profile']).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=['post'], url_path='reject-verification', permission_classes=[IsAdminUser])
    def reject_verification(self, request, pk=None):
        profile = self.get_object()
        serializer = RejectFarmerActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = GovernanceService.reject_farmer(
                actor=request.user,
                farmer_profile_id=profile.id,
                reason=serializer.validated_data['reason'],
                request=request,
            )
        except LookupError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            self.get_serializer(result['profile']).data,
            status=status.HTTP_200_OK,
        )

    def get_object(self):
        queryset = self.filter_queryset(self.get_queryset())
        lookup_url_kwarg = self.lookup_url_kwarg or self.lookup_field
        lookup_val = self.kwargs.get(lookup_url_kwarg)

        # 1. Try matching by FarmerProfile primary key
        try:
            obj = queryset.get(pk=lookup_val)
            self.check_object_permissions(self.request, obj)
            return obj
        except (FarmerProfile.DoesNotExist, ValueError):
            pass

        # 2. Try matching by User ID (fallback for user-centric navigation)
        try:
            obj = queryset.get(user_id=lookup_val)
            self.check_object_permissions(self.request, obj)
            return obj
        except (FarmerProfile.DoesNotExist, ValueError):
            from django.http import Http404
            raise Http404("No FarmerProfile matches the given query.")

    def _resolve_farmer_profile_for_save(self, lookup_val):
        raw = str(lookup_val or '').strip()
        if not raw:
            return None
        try:
            numeric_id = int(raw)
        except (TypeError, ValueError):
            return None
        qs = FarmerProfile.objects.select_related('user')
        profile = qs.filter(pk=numeric_id).first()
        if profile is None:
            profile = qs.filter(user_id=numeric_id).first()
        return profile

    def _unsave_farmer_response(self, request, pk):
        profile = self._resolve_farmer_profile_for_save(pk)
        if profile is not None:
            SavedFarmer.objects.filter(buyer=request.user, farmer_profile=profile).delete()
        return Response({'saved': False, 'farmer_profile': pk}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'delete'], url_path='save')
    def save_farmer(self, request, pk=None):
        if request.method == 'DELETE':
            return self._unsave_farmer_response(request, pk)

        profile = self._resolve_farmer_profile_for_save(pk)
        if (
            profile is None
            or not profile.user.is_active
            or profile.user.deleted_at is not None
            or profile.user.user_type != 'farmer'
        ):
            return Response(
                {'detail': 'This farm profile is unavailable and cannot be saved.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        if profile.user_id == request.user.id:
            return Response(
                {'detail': 'You cannot save your own farm profile.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        receive_updates = bool(request.data.get('receive_updates', True)) if isinstance(request.data, dict) else True

        with transaction.atomic():
            saved_obj, created = SavedFarmer.objects.get_or_create(
                buyer=request.user,
                farmer_profile=profile,
                defaults={'receive_updates': receive_updates},
            )
            if not created and 'receive_updates' in (request.data or {}):
                saved_obj.receive_updates = receive_updates
                saved_obj.save(update_fields=['receive_updates'])
        return Response(
            {
                'saved': True,
                'already_saved': not created,
                'farmer_profile': profile.id,
                'farm_name': profile.farm_name,
                'receive_updates': saved_obj.receive_updates,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['patch'], url_path='follow-updates', permission_classes=[permissions.IsAuthenticated])
    def follow_updates(self, request, pk=None):
        if request.user.user_type != 'buyer':
            return Response(
                {'detail': 'Only buyers can update followed farm notifications.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        profile = self._resolve_farmer_profile_for_save(pk)
        if profile is None:
            return Response({'detail': 'Farm profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        saved_obj = SavedFarmer.objects.filter(buyer=request.user, farmer_profile=profile).first()
        if saved_obj is None:
            return Response(
                {'detail': 'Save or follow this farm before toggling update preferences.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if 'receive_updates' not in request.data:
            return Response({'receive_updates': 'This field is required.'}, status=status.HTTP_400_BAD_REQUEST)
        val = request.data.get('receive_updates')
        next_val = val if isinstance(val, bool) else str(val).strip().lower() in ('true', '1', 'yes')
        saved_obj.receive_updates = next_val
        saved_obj.save(update_fields=['receive_updates'])
        return Response({'saved': True, 'farmer_profile': profile.id, 'receive_updates': saved_obj.receive_updates})

    @action(detail=True, methods=['post'], url_path='unsave')
    def unsave_farmer(self, request, pk=None):
        return self._unsave_farmer_response(request, pk)

    @action(detail=False, methods=['get'])
    def saved(self, request):
        qs = (
            FarmerProfile.objects.select_related('user', 'verified_by')
            .annotate(
                _is_saved_by_user=Exists(
                    SavedFarmer.objects.filter(buyer=request.user, farmer_profile_id=OuterRef('pk'))
                )
            )
            .filter(
                saved_by_buyers__buyer=request.user,
                user__is_active=True,
                user__deleted_at__isnull=True,
                user__user_type='farmer',
            )
            .order_by('-saved_by_buyers__created_at', '-id')
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)


class AdminAuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Immutable Web Admin audit log endpoint (/api/accounts/audit-logs/).
    """
    serializer_class = AdminAuditLogSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ['get', 'head', 'options']
    filter_backends = [filters.SearchFilter]
    search_fields = ['action', 'target_type', 'target_label', 'reason', 'actor_email', 'actor_username']

    def get_queryset(self):
        if not is_admin_user(self.request.user):
            return AdminAuditLog.objects.none()
        qs = AdminAuditLog.objects.select_related('actor').all()
        action_filter = self.request.query_params.get('action', '').strip()
        if action_filter:
            qs = qs.filter(action=action_filter)
        target_type = self.request.query_params.get('target_type', '').strip()
        if target_type:
            qs = qs.filter(target_type=target_type)
        target_id = self.request.query_params.get('target_id', '').strip()
        if target_id:
            try:
                qs = qs.filter(target_id=int(target_id))
            except (TypeError, ValueError):
                raise ValidationError({'target_id': 'target_id must be an integer.'})
        actor_id = self.request.query_params.get('actor', '').strip()
        if actor_id:
            try:
                qs = qs.filter(actor_id=int(actor_id))
            except (TypeError, ValueError):
                raise ValidationError({'actor': 'actor must be an integer.'})
        return qs.order_by('-created_at', '-id')


class BuyerProfileViewSet(viewsets.ModelViewSet):
    queryset = BuyerProfile.objects.all()
    serializer_class = BuyerProfileSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [permissions.IsAuthenticated(), IsBuyer()]
        return [permissions.IsAuthenticated(), IsOwnerOrAdmin()]

    def get_queryset(self):
        if is_admin_user(self.request.user):
            return BuyerProfile.objects.all()
        return BuyerProfile.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        if BuyerProfile.objects.filter(user=self.request.user).exists():
            raise ValidationError({'detail': 'Buyer profile already exists for this user.'})
        serializer.save(user=self.request.user)


class DashboardStatsView(APIView):
    """
    GET /api/accounts/dashboard-stats/
    Returns summary statistics for the logged-in user's dashboard.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from analytics.services import (
            get_net_order_revenue_expression,
            get_verified_collected_orders_queryset,
            get_verified_farmer_items_queryset,
        )
        from orders.models import Order, OrderItem
        from products.models import Product
        from django.db.models import DecimalField, ExpressionWrapper, Sum, F

        user = request.user

        if user.user_type == 'farmer':
            total_products = Product.objects.filter(farmer=user).count()
            farmer_order_items = OrderItem.objects.filter(farmer=user)
            total_orders = farmer_order_items.values('order').distinct().count()
            pending_orders = farmer_order_items.filter(status='pending').values('order').distinct().count()
            revenue_expr = ExpressionWrapper(
                F('quantity') * F('price'),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            )
            total_revenue = get_verified_farmer_items_queryset(farmer_order_items).aggregate(
                total=Sum(revenue_expr)
            )['total'] or 0.0
            return Response({
                'total_orders': total_orders,
                'pending_orders': pending_orders,
                'total_products': total_products,
                'total_revenue': float(total_revenue),
            })
        else:
            buyer_orders = Order.objects.filter(buyer=user)
            total_orders = buyer_orders.count()
            pending_orders = buyer_orders.filter(status__in=['pending', 'processing']).count()
            total_spent = get_verified_collected_orders_queryset(buyer_orders).aggregate(
                total=Sum(get_net_order_revenue_expression())
            )['total'] or 0.0
            return Response({
                'total_orders': total_orders,
                'pending_orders': pending_orders,
                'total_revenue': float(total_spent),
                'total_products': 0,
            })