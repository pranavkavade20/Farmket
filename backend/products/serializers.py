from django.utils.text import slugify
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers
from .models import Category, InventoryAdjustment, MandiPriceBenchmark, Product, ProductImage, Review, SavedProduct

ALLOWED_CATEGORY_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp'}
MAX_CATEGORY_IMAGE_BYTES = 5 * 1024 * 1024


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'image', 'is_active', 'product_count']
        read_only_fields = ['slug']

    def validate_name(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Category name must be at least 2 characters.')
        if not slugify(cleaned):
            raise serializers.ValidationError('Category name must contain alphanumeric characters.')
        qs = Category.objects.filter(name__iexact=cleaned)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A category with this name already exists.')
        return cleaned

    def validate_image(self, value):
        if value is None:
            return value
        name = (getattr(value, 'name', '') or '').lower()
        ext = '.' + name.rsplit('.', 1)[-1] if '.' in name else ''
        if ext not in ALLOWED_CATEGORY_IMAGE_EXTS:
            raise serializers.ValidationError(
                'Unsupported category image format. Allowed: JPG, JPEG, PNG, WebP.'
            )
        if getattr(value, 'size', 0) > MAX_CATEGORY_IMAGE_BYTES:
            raise serializers.ValidationError('Category image size cannot exceed 5 MB.')
        try:
            pos = value.tell()
        except Exception:
            pos = None
        try:
            img = Image.open(value)
            img.verify()
        except (UnidentifiedImageError, OSError, ValueError):
            raise serializers.ValidationError('Invalid or corrupted image file.')
        finally:
            if pos is not None:
                try:
                    value.seek(pos)
                except Exception:
                    pass
        return value

    def create(self, validated_data):
        base_slug = slugify(validated_data['name'])
        max_len = Category._meta.get_field('slug').max_length or 50
        candidate = base_slug[:max_len]
        counter = 2
        while Category.objects.filter(slug=candidate).exists():
            suffix = f"-{counter}"
            candidate = f"{base_slug[:max_len - len(suffix)]}{suffix}"
            counter += 1
        validated_data['slug'] = candidate
        return super().create(validated_data)


class CategoryStatusActionSerializer(serializers.Serializer):
    reason = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=500,
        trim_whitespace=True,
    )


class ModerationReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=5, max_length=500, trim_whitespace=True)


class AdminReviewModerationSerializer(serializers.ModelSerializer):
    buyer_username = serializers.ReadOnlyField(source='buyer.username')
    buyer_email = serializers.ReadOnlyField(source='buyer.email')
    product_name = serializers.ReadOnlyField(source='product.name')
    product_slug = serializers.ReadOnlyField(source='product.slug')
    farmer_username = serializers.ReadOnlyField(source='product.farmer.username')

    class Meta:
        model = Review
        fields = [
            'id',
            'product',
            'product_name',
            'product_slug',
            'farmer_username',
            'buyer',
            'buyer_username',
            'buyer_email',
            'rating',
            'comment',
            'created_at',
        ]
        read_only_fields = fields

class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ['id', 'image', 'is_primary', 'uploaded_at']

class ReviewSerializer(serializers.ModelSerializer):
    buyer_name = serializers.ReadOnlyField(source='buyer.username')
    
    class Meta:
        model = Review
        fields = ['id', 'buyer', 'buyer_name', 'rating', 'comment', 'created_at']
        read_only_fields = ['buyer', 'created_at']

class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.ReadOnlyField(source='category.name')
    farmer_name = serializers.SerializerMethodField()
    farm_name = serializers.SerializerMethodField()
    farm_location = serializers.SerializerMethodField()
    is_farmer_verified = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    images = ProductImageSerializer(many=True, read_only=True)
    reviews = ReviewSerializer(many=True, read_only=True)
    is_low_stock = serializers.ReadOnlyField()
    market_state = serializers.ReadOnlyField()
    crop_stage = serializers.SerializerMethodField()
    progress_percentage = serializers.SerializerMethodField()
    harvest_countdown = serializers.SerializerMethodField()
    reservation_count = serializers.SerializerMethodField()
    reserved_quantity = serializers.SerializerMethodField()
    available_quantity = serializers.SerializerMethodField()
    is_prebookable = serializers.SerializerMethodField()
    prebook_cutoff_days = serializers.SerializerMethodField()
    prebook_closes_on = serializers.SerializerMethodField()
    is_prebook_cutoff_reached = serializers.SerializerMethodField()
    expected_harvest_date = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()
    active_crop_growth_id = serializers.SerializerMethodField()
    
    class Meta:
        model = Product
        fields = [
            'id', 'farmer', 'farmer_name', 'farm_name', 'farm_location',
            'is_farmer_verified', 'is_saved', 'average_rating', 'reviews_count',
            'distance_km',
            'category', 'category_name',
            'name', 'slug', 'description', 'price', 'unit', 'stock_quantity',
            'minimum_order', 'is_organic', 'harvest_date', 'harvest_grade',
            'shelf_life_days', 'low_stock_threshold', 'storage_tip',
            'harvest_lot_code', 'is_low_stock', 'is_available',
            'views', 'created_at', 'updated_at', 'images', 'reviews', 'in_stock',
            'market_state', 'crop_stage', 'progress_percentage', 'harvest_countdown',
            'reservation_count', 'reserved_quantity', 'available_quantity', 'is_prebookable',
            'prebook_cutoff_days', 'prebook_closes_on', 'is_prebook_cutoff_reached',
            'expected_harvest_date',
            'is_following', 'active_crop_growth_id'
        ]
        read_only_fields = ['slug', 'views', 'created_at', 'updated_at', 'farmer']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        from accounts.permissions import is_admin_user

        is_owner_or_admin = bool(
            request
            and request.user
            and request.user.is_authenticated
            and (request.user.id == instance.farmer_id or is_admin_user(request.user))
        )
        if not is_owner_or_admin:
            data.pop('low_stock_threshold', None)
        return data

    def get_farmer_name(self, obj):
        name = obj.farmer.get_full_name()
        return name if name else obj.farmer.username

    def get_farm_name(self, obj):
        profile = getattr(obj.farmer, 'farmer_profile', None)
        if profile and profile.farm_name:
            return profile.farm_name
        return self.get_farmer_name(obj)

    def get_farm_location(self, obj):
        profile = getattr(obj.farmer, 'farmer_profile', None)
        return profile.location if profile and profile.location else ''

    def get_is_farmer_verified(self, obj):
        profile = getattr(obj.farmer, 'farmer_profile', None)
        return bool(profile and profile.verification_status == 'verified')

    def get_is_saved(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated or request.user.user_type != 'buyer':
            return False
        annotated = getattr(obj, '_is_saved_by_user', None)
        if annotated is not None:
            return bool(annotated)
        return SavedProduct.objects.filter(buyer=request.user, product=obj).exists()

    def get_average_rating(self, obj):
        annotated = getattr(obj, 'avg_rating', None)
        if annotated is not None:
            return round(float(annotated), 1)
        reviews = list(obj.reviews.all())
        if not reviews:
            return None
        return round(sum(r.rating for r in reviews) / len(reviews), 1)

    def get_reviews_count(self, obj):
        annotated = getattr(obj, 'rev_count', None)
        if annotated is not None:
            return int(annotated)
        return obj.reviews.count()

    def get_distance_km(self, obj):
        distance = getattr(obj, 'distance_km', None)
        if distance is None:
            return None
        return round(float(distance), 2)

    def get_crop_stage(self, obj):
        growth = obj.active_crop_growth
        return growth.stage if growth else None

    def get_progress_percentage(self, obj):
        growth = obj.active_crop_growth
        return growth.progress_percentage if growth else 0.0

    def get_harvest_countdown(self, obj):
        growth = obj.active_crop_growth
        if growth and growth.expected_harvest_date:
            from django.utils import timezone
            days = (growth.expected_harvest_date - timezone.now().date()).days
            return days if days > 0 else 0
        return 0

    def get_reservation_count(self, obj):
        growth = obj.active_crop_growth
        if growth:
            if hasattr(growth, 'active_reservations'):
                return len(growth.active_reservations)
            return growth.reservations.filter(reservation_status__in=['PENDING', 'CONFIRMED']).count()
        return 0

    def get_reserved_quantity(self, obj):
        growth = obj.active_crop_growth
        if growth:
            if hasattr(growth, 'active_reservations'):
                return float(sum(r.quantity_reserved for r in growth.active_reservations))
            from django.db.models import Sum
            res = growth.reservations.filter(reservation_status__in=['PENDING', 'CONFIRMED']).aggregate(Sum('quantity_reserved'))
            return float(res['quantity_reserved__sum']) if res['quantity_reserved__sum'] else 0.0
        return 0.0

    def get_available_quantity(self, obj):
        growth = obj.active_crop_growth
        return float(growth.available_quantity) if growth else 0.0

    def get_is_prebookable(self, obj):
        growth = obj.active_crop_growth
        return obj.market_state == 'READY_FOR_PREBOOKING' and bool(growth and not growth.is_within_prebook_cutoff())

    def get_prebook_cutoff_days(self, obj):
        growth = obj.active_crop_growth
        return int(growth.prebook_cutoff_days or 0) if growth else 0

    def get_prebook_closes_on(self, obj):
        growth = obj.active_crop_growth
        if growth and growth.prebook_closes_on:
            return growth.prebook_closes_on.isoformat()
        return None

    def get_is_prebook_cutoff_reached(self, obj):
        growth = obj.active_crop_growth
        return bool(growth and growth.is_within_prebook_cutoff())

    def get_expected_harvest_date(self, obj):
        growth = obj.active_crop_growth
        if growth and growth.expected_harvest_date:
            return growth.expected_harvest_date.isoformat()
        return None

    def get_is_following(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            growth = obj.active_crop_growth
            if growth:
                if hasattr(growth, 'current_user_follower'):
                    return len(growth.current_user_follower) > 0
                return growth.followers.filter(buyer=request.user).exists()
        return False

    def get_active_crop_growth_id(self, obj):
        growth = obj.active_crop_growth
        return growth.id if growth else None


class InventoryAdjustmentSerializer(serializers.ModelSerializer):
    actor_username = serializers.ReadOnlyField(source='actor.username')

    class Meta:
        model = InventoryAdjustment
        fields = [
            'id',
            'product',
            'actor',
            'actor_username',
            'delta',
            'previous_stock',
            'new_stock',
            'reason',
            'lot_code',
            'created_at',
        ]
        read_only_fields = fields


class QuickRestockSerializer(serializers.Serializer):
    add_quantity = serializers.IntegerField(required=False, min_value=-100000, max_value=100000)
    set_quantity = serializers.IntegerField(required=False, min_value=0, max_value=1000000)
    harvest_lot_code = serializers.CharField(required=False, allow_blank=True, max_length=40, trim_whitespace=True)
    harvest_grade = serializers.ChoiceField(
        choices=Product.HARVEST_GRADE_CHOICES,
        required=False,
    )
    shelf_life_days = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=365)
    low_stock_threshold = serializers.IntegerField(required=False, min_value=0, max_value=100000)
    storage_tip = serializers.CharField(required=False, allow_blank=True, max_length=240, trim_whitespace=True)
    harvest_date = serializers.DateField(required=False, allow_null=True)
    is_available = serializers.BooleanField(required=False)
    reason = serializers.CharField(required=False, allow_blank=True, max_length=120, trim_whitespace=True)

    def validate(self, attrs):
        if 'add_quantity' not in attrs and 'set_quantity' not in attrs:
            raise serializers.ValidationError('Provide add_quantity or set_quantity.')
        if 'add_quantity' in attrs and 'set_quantity' in attrs:
            raise serializers.ValidationError('Provide either add_quantity or set_quantity, not both.')
        return attrs


class DuplicateProductSerializer(serializers.Serializer):
    name = serializers.CharField(required=False, allow_blank=False, max_length=200, trim_whitespace=True)
    stock_quantity = serializers.IntegerField(required=False, min_value=0, max_value=1000000, default=0)
    is_available = serializers.BooleanField(required=False, default=False)
    harvest_lot_code = serializers.CharField(required=False, allow_blank=True, max_length=40, trim_whitespace=True)


class MandiPriceBenchmarkSerializer(serializers.ModelSerializer):
    category_name = serializers.ReadOnlyField(source='category.name')

    class Meta:
        model = MandiPriceBenchmark
        fields = [
            'id',
            'commodity_name',
            'category',
            'category_name',
            'market_name',
            'state',
            'unit',
            'min_price',
            'modal_price',
            'max_price',
            'reference_date',
            'source_label',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']

    def validate(self, attrs):
        min_p = attrs.get('min_price', getattr(self.instance, 'min_price', None))
        modal_p = attrs.get('modal_price', getattr(self.instance, 'modal_price', None))
        max_p = attrs.get('max_price', getattr(self.instance, 'max_price', None))
        if min_p is not None and max_p is not None and min_p > max_p:
            raise serializers.ValidationError({'max_price': 'max_price must be greater than or equal to min_price.'})
        if min_p is not None and modal_p is not None and modal_p < min_p:
            raise serializers.ValidationError({'modal_price': 'modal_price cannot be less than min_price.'})
        if max_p is not None and modal_p is not None and modal_p > max_p:
            raise serializers.ValidationError({'modal_price': 'modal_price cannot exceed max_price.'})
        return attrs


class MandiPriceBenchmarkCsvRowSerializer(MandiPriceBenchmarkSerializer):
    """Validates CSV rows for Mandi upsert without rejecting existing unique keys."""

    class Meta(MandiPriceBenchmarkSerializer.Meta):
        validators = []
