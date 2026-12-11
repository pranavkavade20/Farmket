import math
from django.db import transaction
from django.db.models import Count, ExpressionWrapper, FloatField, Q, Value
from django.db.models.functions import ACos, Cast, Cos, Greatest, Least, Radians, Sin
from rest_framework import viewsets, permissions, filters, status, mixins
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from accounts.permissions import IsAdminUser, is_admin_user
from accounts.services.audit_service import AdminAuditService
from .models import Category, Product, ProductImage, Review
from .serializers import (
    AdminReviewModerationSerializer,
    CategorySerializer,
    CategoryStatusActionSerializer,
    ModerationReasonSerializer,
    ProductSerializer,
    ProductImageSerializer,
    ReviewSerializer,
)
from .permissions import IsFarmerOwnerOrReadOnly, IsBuyerOwnerOrReadOnly

EARTH_RADIUS_KM = 6371.0


class _CategoryConflictError(APIException):
    status_code = 409
    default_detail = 'Category already has the requested active state.'
    default_code = 'conflict'


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.annotate(product_count=Count('products')).order_by('name', 'id')
    serializer_class = CategorySerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    lookup_field = 'slug'

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'activate', 'deactivate']:
            return [IsAdminUser()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        qs = Category.objects.annotate(product_count=Count('products')).order_by('name', 'id')
        user = getattr(self.request, 'user', None)
        if not is_admin_user(user):
            return qs.filter(is_active=True)

        is_active_param = self.request.query_params.get('is_active', '').strip().lower()
        if is_active_param:
            if is_active_param not in ('true', 'false'):
                raise ValidationError({'is_active': 'is_active must be true or false.'})
            qs = qs.filter(is_active=(is_active_param == 'true'))

        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(description__icontains=search)
                | Q(slug__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        with transaction.atomic():
            category = serializer.save()
            AdminAuditService.record(
                actor=self.request.user,
                action='category.create',
                target_type='category',
                target_id=category.id,
                target_label=category.name,
                reason=f'Created category "{category.name}"',
                metadata={'slug': category.slug, 'is_active': category.is_active},
                request=self.request,
            )

    def perform_update(self, serializer):
        previous = self.get_object()
        prev_snapshot = {
            'name': previous.name,
            'is_active': previous.is_active,
        }
        with transaction.atomic():
            category = serializer.save()
            AdminAuditService.record(
                actor=self.request.user,
                action='category.update',
                target_type='category',
                target_id=category.id,
                target_label=category.name,
                reason=f'Updated category "{category.name}"',
                metadata={
                    'previous': prev_snapshot,
                    'new': {'name': category.name, 'is_active': category.is_active},
                },
                request=self.request,
            )

    def destroy(self, request, *args, **kwargs):
        return Response(
            {'detail': 'Categories cannot be permanently deleted. Deactivate the category instead.'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    @action(detail=True, methods=['post'])
    def deactivate(self, request, slug=None):
        category = self.get_object()
        action_serializer = CategoryStatusActionSerializer(data=request.data)
        action_serializer.is_valid(raise_exception=True)
        reason = action_serializer.validated_data.get('reason', '') or f'Deactivated category "{category.name}"'

        with transaction.atomic():
            locked = Category.objects.select_for_update().get(pk=category.pk)
            if not locked.is_active:
                raise _CategoryConflictError('Category is already deactivated.')
            locked.is_active = False
            locked.save(update_fields=['is_active'])
            AdminAuditService.record(
                actor=request.user,
                action='category.deactivate',
                target_type='category',
                target_id=locked.id,
                target_label=locked.name,
                reason=reason,
                metadata={'slug': locked.slug, 'previous_active': True, 'new_active': False},
                request=request,
            )
        refreshed = self.get_queryset().get(pk=category.pk)
        return Response(self.get_serializer(refreshed).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def activate(self, request, slug=None):
        category = self.get_object()
        action_serializer = CategoryStatusActionSerializer(data=request.data)
        action_serializer.is_valid(raise_exception=True)
        reason = action_serializer.validated_data.get('reason', '') or f'Restored category "{category.name}"'

        with transaction.atomic():
            locked = Category.objects.select_for_update().get(pk=category.pk)
            if locked.is_active:
                raise _CategoryConflictError('Category is already active.')
            locked.is_active = True
            locked.save(update_fields=['is_active'])
            AdminAuditService.record(
                actor=request.user,
                action='category.activate',
                target_type='category',
                target_id=locked.id,
                target_label=locked.name,
                reason=reason,
                metadata={'slug': locked.slug, 'previous_active': False, 'new_active': True},
                request=request,
            )
        refreshed = self.get_queryset().get(pk=category.pk)
        return Response(self.get_serializer(refreshed).data, status=status.HTTP_200_OK)


class ProductViewSet(viewsets.ModelViewSet):
    queryset = (
        Product.objects
        .select_related('farmer', 'farmer__farmer_profile', 'category')
        .prefetch_related('images', 'reviews')
    )
    serializer_class = ProductSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category__slug', 'is_organic', 'is_available', 'farmer']
    search_fields = ['name', 'description', 'farmer__username', 'farmer__farmer_profile__location', 'farmer__farmer_profile__farm_name']
    ordering_fields = ['price', 'created_at', 'views']
    lookup_field = 'slug'

    def get_permissions(self):
        from accounts.permissions import IsFarmer, IsBuyer
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsFarmer(), IsFarmerOwnerOrReadOnly()]
        elif self.action in ['follow', 'unfollow', 'reserve', 'waitlist', 'reservations', 'followed']:
            return [permissions.IsAuthenticated(), IsBuyer()]
        return [permissions.IsAuthenticatedOrReadOnly()]

    def _parse_geo_params(self):
        raw_lat = self.request.query_params.get('lat', '').strip()
        raw_lng = self.request.query_params.get('lng', '').strip()
        raw_radius = self.request.query_params.get('radius_km', '').strip()

        if bool(raw_lat) != bool(raw_lng):
            raise ValidationError({'detail': 'Both lat and lng query parameters must be provided together.'})

        lat = lng = radius_km = None
        if raw_lat and raw_lng:
            try:
                lat = float(raw_lat)
                lng = float(raw_lng)
            except (TypeError, ValueError):
                raise ValidationError({'detail': 'Invalid lat or lng coordinate value.'})
            if not (math.isfinite(lat) and math.isfinite(lng)) or not (-90.0 <= lat <= 90.0) or not (-180.0 <= lng <= 180.0):
                raise ValidationError({'detail': 'Coordinates out of range (lat -90..90, lng -180..180).'})

        if raw_radius:
            if lat is None or lng is None:
                raise ValidationError({'detail': 'lat and lng query parameters are required when filtering by radius_km.'})
            try:
                radius_km = float(raw_radius)
            except (TypeError, ValueError):
                raise ValidationError({'detail': 'Invalid radius_km value.'})
            if not math.isfinite(radius_km) or radius_km <= 0:
                raise ValidationError({'detail': 'radius_km must be greater than 0.'})

        return lat, lng, radius_km

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        
        from django.db.models import Prefetch, Q
        from crops.models import CropGrowth, CropReservation, CropFollower
        
        growth_qs = CropGrowth.objects.exclude(
            stage='HARVESTED', available_quantity__lte=0
        ).order_by('-expected_harvest_date')
        
        reservations_qs = CropReservation.objects.filter(reservation_status__in=['PENDING', 'CONFIRMED'])
        
        if user and user.is_authenticated:
            followers_qs = CropFollower.objects.filter(buyer=user)
            growth_qs = growth_qs.prefetch_related(
                Prefetch('followers', queryset=followers_qs, to_attr='current_user_follower'),
                Prefetch('reservations', queryset=reservations_qs, to_attr='active_reservations')
            )
        else:
            growth_qs = growth_qs.prefetch_related(
                Prefetch('reservations', queryset=reservations_qs, to_attr='active_reservations')
            )
            
        qs = qs.prefetch_related(
            Prefetch('crop_growths', queryset=growth_qs, to_attr='prefetched_active_growth')
        )
        
        if not user or not user.is_authenticated:
            qs = qs.filter(is_available=True)
        elif not is_admin_user(user):
            qs = qs.filter(Q(is_available=True) | Q(farmer=user))

        location_q = self.request.query_params.get('location', '').strip()
        if location_q:
            qs = qs.filter(farmer__farmer_profile__location__icontains=location_q)

        lat, lng, radius_km = self._parse_geo_params()
        if lat is not None and lng is not None:
            lat_rad = math.radians(lat)
            lng_rad = math.radians(lng)
            farm_lat_rad = Radians(Cast('farmer__farmer_profile__latitude', FloatField()))
            farm_lng_rad = Radians(Cast('farmer__farmer_profile__longitude', FloatField()))
            cos_arg = (
                Value(math.sin(lat_rad)) * Sin(farm_lat_rad)
                + Value(math.cos(lat_rad)) * Cos(farm_lat_rad) * Cos(farm_lng_rad - Value(lng_rad))
            )
            clamped_cos = Least(Value(1.0), Greatest(Value(-1.0), cos_arg))
            distance_expr = ExpressionWrapper(
                Value(EARTH_RADIUS_KM) * ACos(clamped_cos),
                output_field=FloatField(),
            )
            qs = qs.annotate(distance_km=distance_expr)
            if radius_km is not None:
                qs = qs.filter(
                    farmer__farmer_profile__latitude__isnull=False,
                    farmer__farmer_profile__longitude__isnull=False,
                    distance_km__lte=radius_km,
                )

        prebookable = self.request.query_params.get('prebookable')
        if prebookable == 'true':
            prebook_product_ids = CropGrowth.objects.exclude(stage__in=['HARVESTED']).filter(available_quantity__gt=0).values_list('product_id', flat=True)
            qs = qs.filter(id__in=prebook_product_ids)

        return qs

    def filter_queryset(self, queryset):
        qs = super().filter_queryset(queryset)
        ordering = self.request.query_params.get('ordering', '').strip()
        if ordering in ('distance', '-distance'):
            lat, lng, _ = self._parse_geo_params()
            if lat is None or lng is None:
                raise ValidationError({'detail': 'lat and lng query parameters are required to sort by distance.'})
            order_field = 'distance_km' if ordering == 'distance' else '-distance_km'
            qs = qs.filter(
                farmer__farmer_profile__latitude__isnull=False,
                farmer__farmer_profile__longitude__isnull=False,
            ).order_by(order_field, '-created_at')
        return qs

    def get_object(self):
        queryset = self.filter_queryset(self.get_queryset())
        lookup_url_kwarg = self.lookup_url_kwarg or self.lookup_field
        lookup_value = str(self.kwargs[lookup_url_kwarg])
        
        if lookup_value.isdigit():
            obj = queryset.filter(id=int(lookup_value)).first()
            if obj:
                self.check_object_permissions(self.request, obj)
                return obj
                
        obj = queryset.filter(slug=lookup_value).first()
        if not obj:
            from rest_framework.exceptions import NotFound
            raise NotFound(f"No Product matches the given query '{lookup_value}'.")
        self.check_object_permissions(self.request, obj)
        return obj

    def perform_create(self, serializer):
        serializer.save(farmer=self.request.user)

    def perform_update(self, serializer):
        from django.db import transaction
        from crops.models import Waitlist
        from crops.tasks import schedule_waitlist_notification

        old_stock = serializer.instance.stock_quantity
        with transaction.atomic():
            product = serializer.save()
            if product.is_available and product.stock_quantity > old_stock:
                for growth_id in (
                    Waitlist.objects.filter(crop_growth__product_id=product.pk, notified=False)
                    .values_list('crop_growth_id', flat=True)
                    .distinct()
                ):
                    schedule_waitlist_notification(growth_id)

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def featured(self, request):
        """Return top 8 products ordered by views."""
        products = self.get_queryset().order_by('-views')[:8]
        serializer = self.get_serializer(products, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def follow(self, request, slug=None):
        product = self.get_object()
        growth = product.active_crop_growth
        if not growth:
            return Response({'error': 'No active crop growth'}, status=status.HTTP_400_BAD_REQUEST)
        from crops.models import CropFollower
        follower, created = CropFollower.objects.get_or_create(buyer=request.user, crop_growth=growth)
        if not created:
            return Response({'message': 'Already following'}, status=status.HTTP_200_OK)
        return Response({'status': 'followed'}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def unfollow(self, request, slug=None):
        product = self.get_object()
        growth = product.active_crop_growth
        if not growth:
            return Response({'error': 'No active crop growth'}, status=status.HTTP_400_BAD_REQUEST)
        from crops.models import CropFollower
        CropFollower.objects.filter(buyer=request.user, crop_growth=growth).delete()
        return Response({'status': 'unfollowed'}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def reserve(self, request, slug=None):
        product = self.get_object()
        from services.product_service import ProductService
        
        reservation = ProductService.reserve_crop(
            request.user, product, 
            request.data.get('quantity', 0), 
            request.data.get('expected_delivery_date')
        )
        
        from crops.serializers import CropReservationSerializer
        serializer = CropReservationSerializer(reservation)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def waitlist(self, request, slug=None):
        product = self.get_object()
        from services.product_service import ProductService
        
        ProductService.waitlist_crop(
            request.user, product, 
            request.data.get('quantity', 0)
        )
            
        return Response({'status': 'waitlisted'}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'], url_path='upcoming-harvests', permission_classes=[permissions.AllowAny])
    def upcoming_harvests(self, request):
        qs = self.get_queryset()
        from crops.models import CropGrowth
        prebooking_growths = CropGrowth.objects.exclude(stage__in=['HARVESTED', 'NEAR_HARVEST']).values_list('product_id', flat=True)
        products = qs.filter(id__in=prebooking_growths)[:20]
        serializer = self.get_serializer(products, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def reservations(self, request):
        from crops.models import CropReservation
        from crops.serializers import CropReservationSerializer
        qs = CropReservation.objects.filter(buyer=request.user)
        serializer = CropReservationSerializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def followed(self, request):
        from crops.models import CropFollower
        growth_ids = CropFollower.objects.filter(buyer=request.user).values_list('crop_growth_id', flat=True)
        products = self.get_queryset().filter(crop_growths__id__in=growth_ids).distinct()
        serializer = self.get_serializer(products, many=True)
        return Response(serializer.data)


class ProductImageViewSet(viewsets.ModelViewSet):
    serializer_class = ProductImageSerializer

    def get_permissions(self):
        from accounts.permissions import IsFarmer
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsFarmer(), IsFarmerOwnerOrReadOnly()]
        return [permissions.IsAuthenticatedOrReadOnly()]

    def get_queryset(self):
        return ProductImage.objects.filter(product__slug=self.kwargs.get('product_slug'))

    def perform_create(self, serializer):
        product = get_object_or_404(Product, slug=self.kwargs.get('product_slug'))
        if product.farmer != self.request.user and not is_admin_user(self.request.user):
            raise PermissionDenied("You can only upload images to your own products.")
        serializer.save(product=product)


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer

    def get_permissions(self):
        from accounts.permissions import IsBuyer
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsBuyer(), IsBuyerOwnerOrReadOnly()]
        return [permissions.IsAuthenticatedOrReadOnly()]

    def get_queryset(self):
        return Review.objects.filter(product__slug=self.kwargs.get('product_slug'))

    def perform_create(self, serializer):
        product = get_object_or_404(Product, slug=self.kwargs.get('product_slug'))
        if product.farmer == self.request.user:
            from rest_framework.exceptions import ValidationError
            raise ValidationError("You cannot review your own product.")
        serializer.save(buyer=self.request.user, product=product)


class AdminReviewModerationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Admin-only review inspection and audited removal endpoint (/api/products/admin/reviews/)."""

    serializer_class = AdminReviewModerationSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        if not is_admin_user(self.request.user):
            return Review.objects.none()

        qs = Review.objects.select_related('product', 'product__farmer', 'buyer').order_by('-created_at', '-id')
        rating = self.request.query_params.get('rating', '').strip()
        if rating:
            try:
                rating_int = int(rating)
            except ValueError:
                raise ValidationError({'rating': 'rating must be an integer between 1 and 5.'})
            if not (1 <= rating_int <= 5):
                raise ValidationError({'rating': 'rating must be between 1 and 5.'})
            qs = qs.filter(rating=rating_int)

        product_id = self.request.query_params.get('product', '').strip()
        if product_id:
            try:
                qs = qs.filter(product_id=int(product_id))
            except ValueError:
                raise ValidationError({'product': 'product must be a valid integer ID.'})

        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(comment__icontains=search)
                | Q(product__name__icontains=search)
                | Q(buyer__username__icontains=search)
                | Q(buyer__email__icontains=search)
            )
        return qs

    @action(detail=True, methods=['post'])
    def remove(self, request, pk=None):
        review = self.get_object()
        serializer = ModerationReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data['reason']

        with transaction.atomic():
            locked = Review.objects.select_for_update().get(pk=review.pk)
            snapshot = {
                'product_id': locked.product_id,
                'product_name': locked.product.name if locked.product else '',
                'buyer_id': locked.buyer_id,
                'buyer_username': locked.buyer.username if locked.buyer else '',
                'rating': locked.rating,
                'comment_excerpt': (locked.comment or '')[:200],
            }
            review_id = locked.id
            target_label = f'Review #{review_id} on {snapshot["product_name"] or "Product"}'
            locked.delete()
            audit = AdminAuditService.record(
                actor=request.user,
                action='review.delete',
                target_type='review',
                target_id=review_id,
                target_label=target_label,
                reason=reason,
                metadata=snapshot,
                request=request,
            )

        return Response(
            {'detail': 'Review removed by moderation.', 'audit_log_id': audit.id},
            status=status.HTTP_200_OK,
        )
