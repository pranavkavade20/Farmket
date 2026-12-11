from django.utils.text import slugify
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers
from .models import Category, Product, ProductImage, Review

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
    distance_km = serializers.SerializerMethodField()
    images = ProductImageSerializer(many=True, read_only=True)
    reviews = ReviewSerializer(many=True, read_only=True)
    market_state = serializers.ReadOnlyField()
    crop_stage = serializers.SerializerMethodField()
    progress_percentage = serializers.SerializerMethodField()
    harvest_countdown = serializers.SerializerMethodField()
    reservation_count = serializers.SerializerMethodField()
    reserved_quantity = serializers.SerializerMethodField()
    available_quantity = serializers.SerializerMethodField()
    is_prebookable = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()
    active_crop_growth_id = serializers.SerializerMethodField()
    
    class Meta:
        model = Product
        fields = [
            'id', 'farmer', 'farmer_name', 'farm_name', 'farm_location', 'distance_km',
            'category', 'category_name',
            'name', 'slug', 'description', 'price', 'unit', 'stock_quantity',
            'minimum_order', 'is_organic', 'harvest_date', 'is_available',
            'views', 'created_at', 'updated_at', 'images', 'reviews', 'in_stock',
            'market_state', 'crop_stage', 'progress_percentage', 'harvest_countdown',
            'reservation_count', 'reserved_quantity', 'available_quantity', 'is_prebookable',
            'is_following', 'active_crop_growth_id'
        ]
        read_only_fields = ['slug', 'views', 'created_at', 'updated_at', 'farmer']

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
        return obj.market_state == 'READY_FOR_PREBOOKING'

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
