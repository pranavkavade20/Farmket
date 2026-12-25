import csv
import io
from decimal import Decimal, InvalidOperation
import math
from django.db import transaction
from django.db.models import Avg, Count, Exists, ExpressionWrapper, F, FloatField, OuterRef, Q, Value
from django.db.models.functions import ACos, Cast, Cos, Greatest, Least, Radians, Sin
from rest_framework import viewsets, permissions, filters, status, mixins
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from accounts.models import SavedFarmer
from accounts.permissions import IsAdminUser, is_admin_user
from accounts.services.audit_service import AdminAuditService
from notifications.models import UserNotificationPreference
from services.notification_service import NotificationService
from .models import Category, InventoryAdjustment, MandiPriceBenchmark, Product, ProductImage, Review, SavedProduct
from .serializers import (
    AdminReviewModerationSerializer,
    CategorySerializer,
    CategoryStatusActionSerializer,
    DuplicateProductSerializer,
    InventoryAdjustmentSerializer,
    MandiPriceBenchmarkCsvRowSerializer,
    MandiPriceBenchmarkSerializer,
    ModerationReasonSerializer,
    ProductSerializer,
    ProductImageSerializer,
    QuickRestockSerializer,
    ReviewSerializer,
)
from .permissions import IsFarmerOwnerOrReadOnly, IsBuyerOwnerOrReadOnly

EARTH_RADIUS_KM = 6371.0


class _CategoryConflictError(APIException):
    status_code = 409
    default_detail = 'Category already has the requested active state.'
    default_code = 'conflict'


CATEGORY_PUBLIC_CACHE_KEY = 'farmket:categories:active:v1'
CATEGORY_CACHE_TTL_SECONDS = 300


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.annotate(product_count=Count('products')).order_by('name', 'id')
    serializer_class = CategorySerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    lookup_field = 'slug'

    def _invalidate_category_cache(self):
        from farmket.cache_utils import safe_cache_delete
        safe_cache_delete(CATEGORY_PUBLIC_CACHE_KEY)

    def list(self, request, *args, **kwargs):
        user = getattr(request, 'user', None)
        is_default_public_page = (
            not is_admin_user(user)
            and request.query_params.get('page', '1') == '1'
            and not request.query_params.get('search')
            and not request.query_params.get('is_active')
        )
        if is_default_public_page:
            from farmket.cache_utils import safe_cache_get, safe_cache_set
            cached = safe_cache_get(CATEGORY_PUBLIC_CACHE_KEY)
            if cached is not None:
                return Response(cached)
            response = super().list(request, *args, **kwargs)
            if response.status_code == 200:
                safe_cache_set(CATEGORY_PUBLIC_CACHE_KEY, response.data, timeout=CATEGORY_CACHE_TTL_SECONDS)
            return response
        return super().list(request, *args, **kwargs)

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
        self._invalidate_category_cache()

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
        self._invalidate_category_cache()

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
        self._invalidate_category_cache()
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
        self._invalidate_category_cache()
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
    search_fields = [
        'name',
        'description',
        'category__name',
        'farmer__username',
        'farmer__first_name',
        'farmer__last_name',
        'farmer__farmer_profile__location',
        'farmer__farmer_profile__farm_name',
    ]
    ordering_fields = ['price', 'created_at', 'views']
    lookup_field = 'slug'

    def get_permissions(self):
        from accounts.permissions import IsFarmer, IsBuyer
        if self.action in [
            'create', 'update', 'partial_update', 'destroy',
            'quick_restock', 'duplicate', 'inventory_history',
        ]:
            return [permissions.IsAuthenticated(), IsFarmer(), IsFarmerOwnerOrReadOnly()]
        elif self.action in [
            'follow', 'unfollow', 'reserve', 'waitlist', 'reservations', 'followed',
            'save_product', 'unsave_product', 'saved',
        ]:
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
        ).annotate(
            avg_rating=Avg('reviews__rating'),
            rev_count=Count('reviews', distinct=True),
        ).order_by('-created_at', '-id')

        if user and user.is_authenticated and user.user_type == 'buyer':
            qs = qs.annotate(
                _is_saved_by_user=Exists(
                    SavedProduct.objects.filter(buyer=user, product_id=OuterRef('pk'))
                )
            )

        if not user or not user.is_authenticated:
            qs = qs.filter(
                is_available=True,
                farmer__is_active=True,
                farmer__deleted_at__isnull=True,
            )
        elif not is_admin_user(user):
            qs = qs.filter(
                (Q(is_available=True) & Q(farmer__is_active=True) & Q(farmer__deleted_at__isnull=True))
                | Q(farmer=user)
            )

        location_q = self.request.query_params.get('location', '').strip()
        if location_q:
            qs = qs.filter(farmer__farmer_profile__location__icontains=location_q)

        min_price_raw = self.request.query_params.get('min_price', '').strip()
        max_price_raw = self.request.query_params.get('max_price', '').strip()
        min_price_val = max_price_val = None
        if min_price_raw:
            try:
                min_price_val = Decimal(min_price_raw)
            except (InvalidOperation, ValueError):
                raise ValidationError({'min_price': 'min_price must be a valid decimal number.'})
            if not min_price_val.is_finite() or min_price_val < 0:
                raise ValidationError({'min_price': 'min_price cannot be negative.'})
            qs = qs.filter(price__gte=min_price_val)
        if max_price_raw:
            try:
                max_price_val = Decimal(max_price_raw)
            except (InvalidOperation, ValueError):
                raise ValidationError({'max_price': 'max_price must be a valid decimal number.'})
            if not max_price_val.is_finite() or max_price_val < 0:
                raise ValidationError({'max_price': 'max_price cannot be negative.'})
            qs = qs.filter(price__lte=max_price_val)
        if min_price_val is not None and max_price_val is not None and min_price_val > max_price_val:
            raise ValidationError({'detail': 'min_price cannot be greater than max_price.'})

        min_rating_raw = self.request.query_params.get('min_rating', '').strip()
        if min_rating_raw:
            try:
                min_rating_val = float(min_rating_raw)
            except (TypeError, ValueError):
                raise ValidationError({'min_rating': 'min_rating must be a number between 1 and 5.'})
            if not math.isfinite(min_rating_val) or not (1.0 <= min_rating_val <= 5.0):
                raise ValidationError({'min_rating': 'min_rating must be between 1 and 5.'})
            qs = qs.filter(avg_rating__gte=min_rating_val)

        verified_farmer_raw = self.request.query_params.get('verified_farmer', '').strip().lower()
        if verified_farmer_raw:
            if verified_farmer_raw not in ('true', 'false'):
                raise ValidationError({'verified_farmer': 'verified_farmer must be true or false.'})
            if verified_farmer_raw == 'true':
                qs = qs.filter(farmer__farmer_profile__verification_status='verified')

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

        availability_raw = self.request.query_params.get('availability', '').strip().lower()
        if availability_raw:
            if availability_raw not in ('all', 'in_stock', 'prebook'):
                raise ValidationError({'availability': 'availability must be all, in_stock, or prebook.'})
            if availability_raw == 'in_stock':
                qs = qs.filter(is_available=True, stock_quantity__gt=0)
            elif availability_raw == 'prebook':
                prebook_product_ids = CropGrowth.objects.exclude(
                    stage__in=['HARVESTED']
                ).filter(available_quantity__gt=0).values_list('product_id', flat=True)
                qs = qs.filter(id__in=prebook_product_ids)

        prebookable = self.request.query_params.get('prebookable')
        if prebookable == 'true':
            prebook_product_ids = CropGrowth.objects.exclude(stage__in=['HARVESTED']).filter(available_quantity__gt=0).values_list('product_id', flat=True)
            qs = qs.filter(id__in=prebook_product_ids)

        return qs

    def filter_queryset(self, queryset):
        ordering = self.request.query_params.get('ordering', '').strip()
        if ordering in ('distance', '-distance'):
            qs = super().filter_queryset(queryset)
            lat, lng, _ = self._parse_geo_params()
            if lat is None or lng is None:
                raise ValidationError({'detail': 'lat and lng query parameters are required to sort by distance.'})
            order_field = 'distance_km' if ordering == 'distance' else '-distance_km'
            qs = qs.filter(
                farmer__farmer_profile__latitude__isnull=False,
                farmer__farmer_profile__longitude__isnull=False,
            ).order_by(order_field, '-created_at')
            return qs
        if ordering in ('rating', '-rating'):
            # Apply non-ordering filter backends first, then custom nulls-last rating order
            for backend in list(self.filter_backends):
                if backend is not filters.OrderingFilter:
                    queryset = backend().filter_queryset(self.request, queryset, self)
            rating_expr = F('avg_rating').desc(nulls_last=True) if ordering == '-rating' else F('avg_rating').asc(nulls_last=True)
            return queryset.order_by(rating_expr, '-rev_count', '-created_at')
        return super().filter_queryset(queryset)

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

    @staticmethod
    def _notify_followers_on_available_listing(product: Product, event_kind: str = 'new_listing') -> None:
        if not product.is_available or (product.stock_quantity or 0) <= 0:
            return
        followers = list(
            SavedFarmer.objects.filter(
                farmer_profile__user_id=product.farmer_id,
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
        farm_label = followers[0].farmer_profile.farm_name or product.farmer.username
        entries = []
        for f in followers:
            if f.buyer_id in opted_out_ids:
                continue
            dedupe = (
                f'followed_farm_product:{product.id}:{f.buyer_id}'
                if event_kind == 'new_listing'
                else f'followed_farm_restock:{product.id}:{product.stock_quantity}:{f.buyer_id}'
            )
            title = (
                f'Fresh Listing at {farm_label}'
                if event_kind == 'new_listing'
                else f'Back in Stock at {farm_label}'
            )
            entries.append({
                'user': f.buyer,
                'notification_type': 'buyer_alert',
                'title': title,
                'message': f'{product.name} ({product.stock_quantity} {product.unit}) is now available.',
                'content_object': product,
                'data': {
                    'kind': 'followed_farm_product',
                    'product_id': product.id,
                    'product_slug': product.slug,
                    'farmer_id': product.farmer_id,
                },
                'dedupe_key': dedupe,
            })
        if entries:
            NotificationService.notify_users_bulk(entries)

    def perform_create(self, serializer):
        with transaction.atomic():
            product = serializer.save(farmer=self.request.user)
            if product.stock_quantity > 0:
                InventoryAdjustment.objects.create(
                    product=product,
                    actor=self.request.user,
                    delta=product.stock_quantity,
                    previous_stock=0,
                    new_stock=product.stock_quantity,
                    reason='initial_listing',
                    lot_code=product.harvest_lot_code or '',
                )
            if product.is_available and product.stock_quantity > 0:
                self._notify_followers_on_available_listing(product, event_kind='new_listing')

    def perform_update(self, serializer):
        from crops.models import Waitlist
        from crops.tasks import schedule_waitlist_notification

        old_stock = serializer.instance.stock_quantity
        with transaction.atomic():
            product = serializer.save()
            if product.stock_quantity != old_stock:
                InventoryAdjustment.objects.create(
                    product=product,
                    actor=self.request.user,
                    delta=product.stock_quantity - old_stock,
                    previous_stock=old_stock,
                    new_stock=product.stock_quantity,
                    reason='listing_update',
                    lot_code=product.harvest_lot_code or '',
                )
            if product.is_available and product.stock_quantity > old_stock:
                for growth_id in (
                    Waitlist.objects.filter(crop_growth__product_id=product.pk, notified=False)
                    .values_list('crop_growth_id', flat=True)
                    .distinct()
                ):
                    schedule_waitlist_notification(growth_id)

    @action(detail=True, methods=['post'], url_path='quick-restock')
    def quick_restock(self, request, slug=None):
        from crops.models import Waitlist
        from crops.tasks import schedule_waitlist_notification

        target = self.get_object()
        serializer = QuickRestockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data

        with transaction.atomic():
            product = Product.objects.select_for_update().get(pk=target.pk)
            if product.farmer_id != request.user.id and not is_admin_user(request.user):
                raise PermissionDenied('You can only restock your own products.')

            previous_stock = int(product.stock_quantity or 0)
            if 'set_quantity' in payload:
                new_stock = int(payload['set_quantity'])
            else:
                new_stock = previous_stock + int(payload['add_quantity'])

            if new_stock < 0:
                raise ValidationError({'add_quantity': 'Resulting stock quantity cannot be negative.'})

            delta = new_stock - previous_stock
            update_fields = ['stock_quantity', 'updated_at']
            product.stock_quantity = new_stock

            for field in (
                'harvest_lot_code',
                'harvest_grade',
                'shelf_life_days',
                'low_stock_threshold',
                'storage_tip',
                'harvest_date',
                'is_available',
            ):
                if field in payload:
                    setattr(product, field, payload[field])
                    update_fields.append(field)

            product.save(update_fields=update_fields)

            reason = payload.get('reason') or ('quick_restock' if delta >= 0 else 'stock_deduction')
            adjustment = InventoryAdjustment.objects.create(
                product=product,
                actor=request.user,
                delta=delta,
                previous_stock=previous_stock,
                new_stock=new_stock,
                reason=reason,
                lot_code=product.harvest_lot_code or '',
            )

            if product.is_available and new_stock > previous_stock:
                for growth_id in (
                    Waitlist.objects.filter(crop_growth__product_id=product.pk, notified=False)
                    .values_list('crop_growth_id', flat=True)
                    .distinct()
                ):
                    schedule_waitlist_notification(growth_id)
                if previous_stock == 0:
                    self._notify_followers_on_available_listing(product, event_kind='restock')

        refreshed = self.get_queryset().get(pk=product.pk)
        data = self.get_serializer(refreshed).data
        data['last_adjustment'] = InventoryAdjustmentSerializer(adjustment).data
        return Response(data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def duplicate(self, request, slug=None):
        source = self.get_object()
        if source.farmer_id != request.user.id and not is_admin_user(request.user):
            raise PermissionDenied('You can only duplicate your own products.')

        serializer = DuplicateProductSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data

        new_name = payload.get('name') or f"{source.name[:190]} (Copy)"
        initial_stock = int(payload.get('stock_quantity', 0))
        is_available = bool(payload.get('is_available', False)) if initial_stock > 0 or 'is_available' in payload else False

        with transaction.atomic():
            cloned = Product.objects.create(
                farmer=source.farmer,
                category=source.category,
                name=new_name,
                description=source.description,
                price=source.price,
                unit=source.unit,
                stock_quantity=initial_stock,
                minimum_order=source.minimum_order,
                is_organic=source.is_organic,
                harvest_date=source.harvest_date,
                harvest_grade=source.harvest_grade,
                shelf_life_days=source.shelf_life_days,
                low_stock_threshold=source.low_stock_threshold,
                storage_tip=source.storage_tip,
                harvest_lot_code=payload.get('harvest_lot_code', ''),
                is_available=is_available,
            )
            if initial_stock > 0:
                InventoryAdjustment.objects.create(
                    product=cloned,
                    actor=request.user,
                    delta=initial_stock,
                    previous_stock=0,
                    new_stock=initial_stock,
                    reason='duplicated_listing',
                    lot_code=cloned.harvest_lot_code or '',
                )

        refreshed = self.get_queryset().get(pk=cloned.pk)
        return Response(self.get_serializer(refreshed).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'], url_path='inventory-history')
    def inventory_history(self, request, slug=None):
        product = self.get_object()
        if product.farmer_id != request.user.id and not is_admin_user(request.user):
            raise PermissionDenied('You can only inspect inventory history for your own products.')
        qs = InventoryAdjustment.objects.filter(product=product).select_related('actor')
        page = self.paginate_queryset(qs)
        if page is not None:
            ser = InventoryAdjustmentSerializer(page, many=True)
            return self.get_paginated_response(ser.data)
        return Response(InventoryAdjustmentSerializer(qs[:50], many=True).data)

    @action(detail=True, methods=['get'], url_path='mandi-comparison', permission_classes=[permissions.AllowAny])
    def mandi_comparison(self, request, slug=None):
        """Compare a product's price against active local Mandi benchmarks with exact matching unit (P7-MND-01)."""
        product = self.get_object()
        prod_name_lower = (product.name or '').strip().lower()
        name_tokens = [tok for tok in prod_name_lower.replace('-', ' ').split() if len(tok) >= 3]

        candidates_qs = MandiPriceBenchmark.objects.filter(
            is_active=True,
            unit=product.unit,
        ).order_by('-reference_date', 'market_name')

        matched: list[MandiPriceBenchmark] = []
        for bm in candidates_qs[:100]:
            bm_name = (bm.commodity_name or '').strip().lower()
            if not bm_name:
                continue
            if (
                bm_name in prod_name_lower
                or prod_name_lower in bm_name
                or any(tok in bm_name for tok in name_tokens)
            ):
                if bm.category_id is None or product.category_id is None or bm.category_id == product.category_id:
                    matched.append(bm)

        if not matched:
            return Response({
                'comparable': False,
                'product_id': product.id,
                'product_slug': product.slug,
                'product_price': str(product.price),
                'unit': product.unit,
                'reason': f'No matching reference mandi benchmark available per {product.unit}.',
                'benchmarks': [],
            })

        best = matched[0]
        delta_amount = Decimal(product.price) - Decimal(best.modal_price)
        delta_percent = (
            round(float((delta_amount / Decimal(best.modal_price)) * Decimal('100')), 1)
            if best.modal_price > 0
            else 0.0
        )
        if abs(delta_percent) < 1.0:
            price_position = 'at_mandi'
        elif delta_amount < 0:
            price_position = 'below_mandi'
        else:
            price_position = 'above_mandi'

        return Response({
            'comparable': True,
            'product_id': product.id,
            'product_slug': product.slug,
            'product_price': str(product.price),
            'unit': product.unit,
            'primary_benchmark': MandiPriceBenchmarkSerializer(best).data,
            'delta_amount': f'{delta_amount:.2f}',
            'delta_percent': delta_percent,
            'price_position': price_position,
            'source_label': best.source_label,
            'reference_date': best.reference_date.isoformat(),
            'benchmarks': MandiPriceBenchmarkSerializer(matched[:5], many=True).data,
        })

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

    def _find_product_by_lookup(self, lookup_value: str):
        lookup_value = str(lookup_value or '').strip()
        if not lookup_value:
            return None
        qs = Product.objects.select_related('farmer')
        if lookup_value.isdigit():
            prod = qs.filter(pk=int(lookup_value)).first()
            if prod is not None:
                return prod
        return qs.filter(slug=lookup_value).first()

    def _unsave_product_response(self, request, slug):
        product = self._find_product_by_lookup(slug)
        if product is not None:
            SavedProduct.objects.filter(buyer=request.user, product=product).delete()
        return Response({'saved': False, 'slug': str(slug)}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'delete'], url_path='save')
    def save_product(self, request, slug=None):
        if request.method == 'DELETE':
            return self._unsave_product_response(request, slug)

        product = self._find_product_by_lookup(slug)
        if product is None or not product.is_available or not product.farmer.is_active or product.farmer.deleted_at is not None:
            return Response(
                {'detail': 'This produce listing is unavailable and cannot be saved.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        if product.farmer_id == request.user.id:
            return Response(
                {'detail': 'You cannot save your own produce listing.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            _, created = SavedProduct.objects.get_or_create(
                buyer=request.user,
                product=product,
            )
        return Response(
            {
                'saved': True,
                'already_saved': not created,
                'product': product.id,
                'slug': product.slug,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['post'], url_path='unsave')
    def unsave_product(self, request, slug=None):
        return self._unsave_product_response(request, slug)

    @action(detail=False, methods=['get'])
    def saved(self, request):
        qs = (
            self.filter_queryset(self.get_queryset())
            .filter(
                saved_by_buyers__buyer=request.user,
                is_available=True,
                farmer__is_active=True,
                farmer__deleted_at__isnull=True,
            )
            .order_by('-saved_by_buyers__created_at', '-id')
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)


class ProductImageViewSet(viewsets.ModelViewSet):
    serializer_class = ProductImageSerializer

    def get_permissions(self):
        from accounts.permissions import IsFarmer
        if self.action in [
            'create', 'update', 'partial_update', 'destroy',
            'quick_restock', 'duplicate', 'inventory_history',
        ]:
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


class MandiPriceBenchmarkViewSet(viewsets.ModelViewSet):
    """Reference local Mandi price benchmarks: public GET, Web Admin-only create/edit/CSV import (P7-MND-01)."""

    queryset = MandiPriceBenchmark.objects.select_related('category').order_by('-reference_date', 'commodity_name', 'market_name')
    serializer_class = MandiPriceBenchmarkSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [IsAdminUser()]

    def get_queryset(self):
        qs = super().get_queryset()
        user = getattr(self.request, 'user', None)
        if not is_admin_user(user):
            qs = qs.filter(is_active=True)
        unit = self.request.query_params.get('unit', '').strip()
        if unit:
            qs = qs.filter(unit=unit)
        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(commodity_name__icontains=search)
                | Q(market_name__icontains=search)
                | Q(state__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        with transaction.atomic():
            bm = serializer.save(created_by=self.request.user)
            AdminAuditService.record(
                actor=self.request.user,
                action='mandi.create',
                target_type='mandi_benchmark',
                target_id=bm.id,
                target_label=f'{bm.commodity_name} @ {bm.market_name}',
                reason='Added local mandi reference price benchmark',
                metadata={'unit': bm.unit, 'modal_price': str(bm.modal_price), 'reference_date': bm.reference_date.isoformat()},
                request=self.request,
            )

    def perform_update(self, serializer):
        with transaction.atomic():
            bm = serializer.save()
            AdminAuditService.record(
                actor=self.request.user,
                action='mandi.update',
                target_type='mandi_benchmark',
                target_id=bm.id,
                target_label=f'{bm.commodity_name} @ {bm.market_name}',
                reason='Updated local mandi reference price benchmark',
                metadata={'unit': bm.unit, 'modal_price': str(bm.modal_price), 'is_active': bm.is_active},
                request=self.request,
            )

    @action(detail=False, methods=['post'], url_path='import-csv', permission_classes=[IsAdminUser])
    def import_csv(self, request):
        upload = request.FILES.get('file')
        csv_text = request.data.get('csv_content') if upload is None else None
        if upload is not None:
            if upload.size > 2 * 1024 * 1024:
                return Response({'error': 'CSV file size must not exceed 2 MB.'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                raw_text = upload.read().decode('utf-8-sig')
            except UnicodeDecodeError:
                return Response({'error': 'CSV file must be UTF-8 encoded.'}, status=status.HTTP_400_BAD_REQUEST)
        elif isinstance(csv_text, str) and csv_text.strip():
            raw_text = csv_text.strip()
        else:
            return Response({'error': 'Provide a CSV file or csv_content text.'}, status=status.HTTP_400_BAD_REQUEST)

        reader = csv.DictReader(io.StringIO(raw_text))
        required_cols = {'commodity_name', 'market_name', 'unit', 'min_price', 'modal_price', 'max_price', 'reference_date'}
        if not reader.fieldnames or not required_cols.issubset({c.strip() for c in reader.fieldnames}):
            return Response(
                {'error': f'CSV must include columns: {", ".join(sorted(required_cols))}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        imported = 0
        updated = 0
        errors: list[str] = []
        valid_units = {u[0] for u in Product.UNIT_CHOICES}

        with transaction.atomic():
            for idx, row in enumerate(reader, start=2):
                if idx > 501:
                    errors.append('Row limit exceeded (max 500 rows per import).')
                    break
                unit = (row.get('unit') or '').strip()
                if unit not in valid_units:
                    errors.append(f'Row {idx}: invalid unit "{unit}".')
                    continue
                payload = {
                    'commodity_name': (row.get('commodity_name') or '').strip()[:120],
                    'market_name': (row.get('market_name') or '').strip()[:120],
                    'state': (row.get('state') or 'Maharashtra').strip()[:80],
                    'unit': unit,
                    'min_price': row.get('min_price'),
                    'modal_price': row.get('modal_price'),
                    'max_price': row.get('max_price'),
                    'reference_date': (row.get('reference_date') or '').strip(),
                    'source_label': (row.get('source_label') or 'Reference Local Benchmark').strip()[:120],
                    'is_active': True,
                }
                ser = MandiPriceBenchmarkCsvRowSerializer(data=payload)
                if not ser.is_valid():
                    errors.append(f'Row {idx}: {ser.errors}')
                    continue
                v = ser.validated_data
                _, created = MandiPriceBenchmark.objects.update_or_create(
                    commodity_name=v['commodity_name'],
                    market_name=v['market_name'],
                    unit=v['unit'],
                    reference_date=v['reference_date'],
                    defaults={
                        'state': v['state'],
                        'min_price': v['min_price'],
                        'modal_price': v['modal_price'],
                        'max_price': v['max_price'],
                        'source_label': v['source_label'],
                        'is_active': True,
                        'created_by': request.user,
                    },
                )
                if created:
                    imported += 1
                else:
                    updated += 1

            if errors and imported == 0 and updated == 0:
                return Response({'error': 'CSV import failed validation.', 'row_errors': errors}, status=status.HTTP_400_BAD_REQUEST)

            AdminAuditService.record(
                actor=request.user,
                action='mandi.import_csv',
                target_type='mandi_benchmark',
                target_id=0,
                target_label=f'Mandi CSV Import ({imported} new, {updated} updated)',
                reason='Imported reference mandi benchmarks via CSV',
                metadata={'imported': imported, 'updated': updated, 'error_count': len(errors)},
                request=request,
            )

        return Response({'imported': imported, 'updated': updated, 'errors': errors}, status=status.HTTP_200_OK)
