import logging
from rest_framework import viewsets, permissions, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import CursorPagination, PageNumberPagination
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from django.db.models import Count, Exists, OuterRef, Q
from django.db import transaction
from accounts.models import SavedFarmer
from accounts.permissions import IsAdminUser, is_admin_user
from accounts.services.audit_service import AdminAuditService
from notifications.models import UserNotificationPreference
from services.notification_service import NotificationService

from .models import Post, Comment, Like, Save, Share
from .serializers import (
    AdminCommentModerationSerializer,
    CommentModerationActionSerializer,
    CommentSerializer,
    PostModerationActionSerializer,
    PostSerializer,
)
from .services import PostService

logger = logging.getLogger(__name__)


class _ModerationConflictError(APIException):
    status_code = 409
    default_detail = 'Resource already has the requested moderation state.'
    default_code = 'conflict'


class StandardAdminPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 50


class IsCommentAuthorOrAdminForDelete(permissions.BasePermission):
    """Only comment authors may edit comments; only authors or Admins may delete."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if view.action in ('update', 'partial_update'):
            return obj.user_id == request.user.id
        if view.action == 'destroy':
            return obj.user_id == request.user.id or is_admin_user(request.user)
        return is_admin_user(request.user)


class PostCursorPagination(CursorPagination):
    page_size = 10
    ordering = '-created_at' # Needs to match an indexed field

class PostViewSet(viewsets.ModelViewSet):
    serializer_class = PostSerializer
    pagination_class = PostCursorPagination
    filter_backends = [filters.SearchFilter]
    search_fields = ['title', 'description', 'location', 'hashtags__icontains']
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'feed', 'farmer_posts']:
            return [permissions.AllowAny()]
        if self.action in ['moderation_queue', 'moderate']:
            return [IsAdminUser()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = Post.objects.select_related(
            'farmer', 'product', 'category'
        ).prefetch_related(
            'media'
        ).annotate(
            likes_count=Count('likes', distinct=True),
            comments_count=Count('comments', distinct=True),
            shares_count=Count('shares', distinct=True),
        )

        if user.is_authenticated:
            # Optimize is_liked and is_saved
            likes_subquery = Like.objects.filter(post=OuterRef('pk'), user=user)
            saves_subquery = Save.objects.filter(post=OuterRef('pk'), user=user)
            qs = qs.annotate(
                is_liked_by_user=Exists(likes_subquery),
                is_saved_by_user=Exists(saves_subquery)
            )

        if not user.is_authenticated:
            # Guests can only browse active public posts (GAP-06)
            qs = qs.filter(status='active', visibility='public')
        elif self.action in ['list', 'feed']:
            qs = qs.filter(status='active')
            if not is_admin_user(user):
                qs = qs.filter(Q(visibility__in=['public', 'followers']) | Q(farmer=user))
            following_only = str(self.request.query_params.get('following_only', '')).strip().lower()
            if following_only == 'true':
                followed_farmer_ids = SavedFarmer.objects.filter(
                    buyer=user,
                    farmer_profile__user__is_active=True,
                    farmer_profile__user__deleted_at__isnull=True,
                ).values_list('farmer_profile__user_id', flat=True)
                qs = qs.filter(farmer_id__in=followed_farmer_ids)
        elif self.action == 'retrieve':
            if not is_admin_user(user):
                qs = qs.filter(Q(status='active', visibility__in=['public', 'followers']) | Q(farmer=user))
        elif self.action in ['my_posts']:
            qs = qs.filter(farmer=user)
        elif self.action in ['update', 'partial_update']:
            qs = qs.filter(farmer=user)
        elif self.action == 'destroy':
            if not is_admin_user(user):
                qs = qs.filter(farmer=user)

        return qs.order_by('-is_pinned', '-created_at')

    @staticmethod
    def _notify_followed_buyers(post: Post) -> None:
        followers = list(
            SavedFarmer.objects.filter(
                farmer_profile__user_id=post.farmer_id,
                receive_updates=True,
                buyer__is_active=True,
                buyer__deleted_at__isnull=True,
                buyer__user_type='buyer',
            )
            .select_related('buyer', 'farmer_profile')
        )
        if not followers:
            return
        buyer_ids = [f.buyer_id for f in followers]
        opted_out_ids = set(
            UserNotificationPreference.objects.filter(
                user_id__in=buyer_ids,
                followed_farm_updates=False,
            ).values_list('user_id', flat=True)
        )
        farm_label = followers[0].farmer_profile.farm_name or post.farmer.username
        entries = []
        for f in followers:
            if f.buyer_id in opted_out_ids:
                continue
            entries.append({
                'user': f.buyer,
                'notification_type': 'buyer_alert',
                'title': f'New Update from {farm_label}',
                'message': (post.title or post.description or 'Posted a new harvest story')[:180],
                'content_object': post,
                'data': {
                    'kind': 'followed_farm_post',
                    'post_id': post.id,
                    'farmer_id': post.farmer_id,
                },
                'dedupe_key': f'followed_farm_post:{post.id}:{f.buyer_id}',
            })
        if entries:
            NotificationService.notify_users_bulk(entries)

    def create(self, request, *args, **kwargs):
        from accounts.permissions import IsFarmer
        if not IsFarmer().has_permission(request, self):
            return Response({"error": "Only farmers can create posts"}, status=status.HTTP_403_FORBIDDEN)
            
        data = request.data
        media_files = []
        
        # Handle multipart/form-data for media files
        for key in request.FILES:
            if key.startswith('media'):
                f = request.FILES[key]
                ctype = getattr(f, 'content_type', '')
                media_files.append({
                    'file': f,
                    'type': 'image' if ctype.startswith('image') else 'video' if ctype.startswith('video') else 'pdf'
                })
                
        try:
            post = PostService.create_post(request.user, data, media_files)
            # Notify opted-in followers on post commit (P7-RET-01)
            if post.status == 'active' and post.visibility in ('public', 'followers'):
                PostViewSet._notify_followed_buyers(post)
            # Re-fetch with annotations for proper serialization
            post = self.get_queryset().get(id=post.id)
            serializer = self.get_serializer(post)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except ValidationError as e:
            return Response({'error': e.detail if hasattr(e, 'detail') else str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            logger.exception("Error creating post: %s", str(e))
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    def update(self, request, *args, **kwargs):
        post = self.get_object()
        if post.farmer != request.user:
            return Response({"error": "You don't have permission to edit this post."}, status=status.HTTP_403_FORBIDDEN)
            
        data = request.data
        media_to_delete = data.get('media_to_delete', [])
        if isinstance(media_to_delete, str):
            media_to_delete = [int(x.strip()) for x in media_to_delete.split(',') if x.strip().isdigit()]
            
        new_media_files = []
        for key in request.FILES:
            if key.startswith('media'):
                f = request.FILES[key]
                ctype = getattr(f, 'content_type', '')
                new_media_files.append({
                    'file': f,
                    'type': 'image' if ctype.startswith('image') else 'video' if ctype.startswith('video') else 'pdf'
                })
                
        try:
            post = PostService.update_post(post, data, new_media_files, media_to_delete)
            post = self.get_queryset().get(id=post.id)
            serializer = self.get_serializer(post)
            return Response(serializer.data)
        except ValidationError as e:
            return Response({'error': e.detail if hasattr(e, 'detail') else str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            logger.exception("Error updating post %s: %s", post.id, str(e))
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)

    @action(detail=False, methods=['get'])
    def my_posts(self, request):
        qs = self.get_queryset().filter(farmer=request.user)
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)
        
    @action(detail=False, methods=['get'])
    def saved_posts(self, request):
        saved_post_ids = Save.objects.filter(user=request.user).values_list('post_id', flat=True)
        qs = self.get_queryset().filter(id__in=saved_post_ids)
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post', 'delete'])
    def like(self, request, pk=None):
        post = self.get_object()
        if request.method == 'POST':
            like, created = Like.objects.get_or_create(post=post, user=request.user)
            return Response({'liked': True, 'is_liked': True}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
        elif request.method == 'DELETE':
            Like.objects.filter(post=post, user=request.user).delete()
            return Response({'liked': False, 'is_liked': False}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post', 'delete'])
    def save_post(self, request, pk=None):
        post = self.get_object()
        if request.method == 'POST':
            save, created = Save.objects.get_or_create(post=post, user=request.user)
            return Response({'saved': True, 'is_saved': True}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
        elif request.method == 'DELETE':
            Save.objects.filter(post=post, user=request.user).delete()
            return Response({'saved': False, 'is_saved': False}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'])
    def share(self, request, pk=None):
        post = self.get_object()
        platform = request.data.get('platform', '')
        Share.objects.create(post=post, user=request.user, platform=platform)
        return Response({'shared': True})

    def perform_destroy(self, instance):
        if is_admin_user(self.request.user) and instance.farmer_id != self.request.user.id:
            with transaction.atomic():
                locked = Post.objects.select_for_update().get(pk=instance.pk)
                snapshot = {
                    'farmer_id': locked.farmer_id,
                    'farmer_username': locked.farmer.username if locked.farmer else '',
                    'status': locked.status,
                    'title': (locked.title or '')[:120],
                }
                post_id = locked.id
                label = locked.title or f'Post #{post_id}'
                locked.delete()
                AdminAuditService.record(
                    actor=self.request.user,
                    action='post.delete',
                    target_type='post',
                    target_id=post_id,
                    target_label=label,
                    reason='Removed post via admin endpoint',
                    metadata=snapshot,
                    request=self.request,
                )
            return
        instance.delete()

    @action(detail=False, methods=['get'], url_path='moderation-queue', permission_classes=[IsAdminUser])
    def moderation_queue(self, request):
        qs = (
            Post.objects.select_related('farmer', 'product', 'category')
            .prefetch_related('media')
            .annotate(
                likes_count=Count('likes', distinct=True),
                comments_count=Count('comments', distinct=True),
                shares_count=Count('shares', distinct=True),
            )
            .order_by('-created_at', '-id')
        )
        status_filter = request.query_params.get('status', '').strip()
        if status_filter:
            valid_statuses = {choice[0] for choice in Post.STATUS_CHOICES}
            if status_filter not in valid_statuses:
                raise ValidationError({'status': 'Invalid post status filter.'})
            qs = qs.filter(status=status_filter)

        visibility_filter = request.query_params.get('visibility', '').strip()
        if visibility_filter:
            valid_vis = {choice[0] for choice in Post.VISIBILITY_CHOICES}
            if visibility_filter not in valid_vis:
                raise ValidationError({'visibility': 'Invalid visibility filter.'})
            qs = qs.filter(visibility=visibility_filter)

        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(location__icontains=search)
                | Q(farmer__username__icontains=search)
                | Q(farmer__email__icontains=search)
            )

        paginator = StandardAdminPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        serializer = self.get_serializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    def moderate(self, request, pk=None):
        post = self.get_object()
        serializer = PostModerationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        mod_action = serializer.validated_data['action']
        reason = serializer.validated_data['reason']

        with transaction.atomic():
            locked = Post.objects.select_for_update().get(pk=post.pk)
            previous_status = locked.status
            if mod_action == 'archive':
                if locked.status == 'archived':
                    raise _ModerationConflictError('Post is already archived.')
                locked.status = 'archived'
                locked.is_pinned = False
                locked.save(update_fields=['status', 'is_pinned', 'updated_at'])
                audit_action = 'post.archive'
            else:
                if locked.status == 'active':
                    raise _ModerationConflictError('Post is already active.')
                locked.status = 'active'
                locked.save(update_fields=['status', 'updated_at'])
                audit_action = 'post.restore'

            audit = AdminAuditService.record(
                actor=request.user,
                action=audit_action,
                target_type='post',
                target_id=locked.id,
                target_label=locked.title or f'Post #{locked.id}',
                reason=reason,
                metadata={
                    'previous_status': previous_status,
                    'new_status': locked.status,
                    'farmer_id': locked.farmer_id,
                    'farmer_username': locked.farmer.username if locked.farmer else '',
                },
                request=request,
            )

            if audit_action == 'post.archive':
                NotificationService.notify_user(
                    user=locked.farmer,
                    notification_type='system',
                    title='Farmket Post Moderation Notice',
                    message=(
                        f'Your community post "{locked.title or f"#{locked.id}"}" '
                        'was archived by Farmket moderation.'
                    ),
                    content_object=locked,
                    data={'kind': 'farmer_post', 'post_id': locked.id, 'status': locked.status},
                )

        refreshed = self.get_queryset().get(pk=post.pk)
        return Response(
            {
                'post': self.get_serializer(refreshed).data,
                'audit_log_id': audit.id,
            },
            status=status.HTTP_200_OK,
        )


class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'replies']:
            return [permissions.AllowAny()]
        if self.action in ['moderation_queue', 'remove']:
            return [IsAdminUser()]
        return [permissions.IsAuthenticated(), IsCommentAuthorOrAdminForDelete()]

    def get_queryset(self):
        user = self.request.user
        post_id = self.request.query_params.get('post_id')
        qs = Comment.objects.select_related('user', 'post')
        if self.action == 'list':
            qs = qs.filter(parent__isnull=True)

        if not user.is_authenticated:
            qs = qs.filter(post__status='active', post__visibility='public')
        elif not is_admin_user(user):
            qs = qs.filter(
                Q(post__status='active', post__visibility__in=['public', 'followers'])
                | Q(post__farmer=user)
                | Q(user=user)
            )

        if post_id:
            try:
                qs = qs.filter(post_id=int(post_id))
            except ValueError:
                raise ValidationError({'post_id': 'post_id must be an integer.'})
        return qs.order_by('-created_at', '-id')

    def perform_create(self, serializer):
        post = serializer.validated_data['post']
        parent = serializer.validated_data.get('parent')
        user = self.request.user

        can_comment = (
            (post.status == 'active' and post.visibility in ('public', 'followers'))
            or post.farmer_id == user.id
            or is_admin_user(user)
        )
        if not can_comment:
            raise PermissionDenied('You cannot comment on a private or inactive post.')
        if parent is not None and parent.post_id != post.id:
            raise ValidationError({'parent': 'Parent comment does not belong to this post.'})
        serializer.save(user=user)

    def perform_destroy(self, instance):
        if is_admin_user(self.request.user) and instance.user_id != self.request.user.id:
            with transaction.atomic():
                locked = Comment.objects.select_for_update().get(pk=instance.pk)
                snapshot = {
                    'post_id': locked.post_id,
                    'author_id': locked.user_id,
                    'author_username': locked.user.username if locked.user else '',
                    'content_excerpt': (locked.content or '')[:200],
                }
                comment_id = locked.id
                locked.delete()
                AdminAuditService.record(
                    actor=self.request.user,
                    action='comment.delete',
                    target_type='comment',
                    target_id=comment_id,
                    target_label=f'Comment #{comment_id} on Post #{snapshot["post_id"]}',
                    reason='Removed comment via admin endpoint',
                    metadata=snapshot,
                    request=self.request,
                )
            return
        instance.delete()

    @action(detail=True, methods=['get'])
    def replies(self, request, pk=None):
        comment = self.get_object()
        replies = Comment.objects.select_related('user').filter(parent=comment).order_by('created_at')
        serializer = self.get_serializer(replies, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='moderation-queue', permission_classes=[IsAdminUser])
    def moderation_queue(self, request):
        qs = Comment.objects.select_related('user', 'post').order_by('-created_at', '-id')
        post_id = request.query_params.get('post', '').strip()
        if post_id:
            try:
                qs = qs.filter(post_id=int(post_id))
            except ValueError:
                raise ValidationError({'post': 'post must be a valid integer ID.'})
        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(content__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(post__title__icontains=search)
            )
        paginator = StandardAdminPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        serializer = AdminCommentModerationSerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    def remove(self, request, pk=None):
        comment = self.get_object()
        serializer = CommentModerationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data['reason']

        with transaction.atomic():
            locked = Comment.objects.select_for_update().get(pk=comment.pk)
            snapshot = {
                'post_id': locked.post_id,
                'author_id': locked.user_id,
                'author_username': locked.user.username if locked.user else '',
                'content_excerpt': (locked.content or '')[:200],
            }
            comment_id = locked.id
            locked.delete()
            audit = AdminAuditService.record(
                actor=request.user,
                action='comment.delete',
                target_type='comment',
                target_id=comment_id,
                target_label=f'Comment #{comment_id} on Post #{snapshot["post_id"]}',
                reason=reason,
                metadata=snapshot,
                request=request,
            )

        return Response(
            {'detail': 'Comment removed by moderation.', 'audit_log_id': audit.id},
            status=status.HTTP_200_OK,
        )
