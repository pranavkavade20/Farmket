from django.db import models
from accounts.models import User
from django.core.validators import MaxValueValidator, MinValueValidator
from django.utils.text import slugify
from decimal import Decimal

class Category(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to='categories/', blank=True, null=True)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        verbose_name_plural = 'Categories'
        ordering = ['name']
    
    def __str__(self):
        return self.name
    
    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

class Product(models.Model):
    UNIT_CHOICES = (
        ('kg', 'Kilogram'),
        ('g', 'Gram'),
        ('l', 'Liter'),
        ('unit', 'Unit'),
        ('dozen', 'Dozen'),
    )
    HARVEST_GRADE_CHOICES = (
        ('', 'Standard'),
        ('grade_a', 'Grade A / Export Select'),
        ('grade_b', 'Grade B / Value Pack'),
        ('heirloom', 'Heirloom / Organic Select'),
    )
    
    farmer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='products')
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, related_name='products')
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True, blank=True)
    description = models.TextField()
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.00'))])
    unit = models.CharField(max_length=10, choices=UNIT_CHOICES, default='kg')
    stock_quantity = models.IntegerField(validators=[MinValueValidator(0)])
    minimum_order = models.IntegerField(default=1, validators=[MinValueValidator(1)])
    is_organic = models.BooleanField(default=False)
    harvest_date = models.DateField(null=True, blank=True)
    harvest_grade = models.CharField(max_length=20, choices=HARVEST_GRADE_CHOICES, blank=True, default='')
    shelf_life_days = models.PositiveIntegerField(null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(365)])
    low_stock_threshold = models.PositiveIntegerField(default=5, validators=[MinValueValidator(0), MaxValueValidator(100000)])
    storage_tip = models.CharField(max_length=240, blank=True, default='')
    harvest_lot_code = models.CharField(max_length=40, blank=True, default='')
    is_available = models.BooleanField(default=True)
    views = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['slug']),
            models.Index(fields=['category']),
            models.Index(fields=['-created_at']),
            models.Index(fields=['is_available']),
            models.Index(fields=['price']),
            models.Index(fields=['farmer']),
            models.Index(fields=['is_available', '-created_at'], name='prod_avail_created_idx'),
            models.Index(fields=['category', 'is_available', 'price'], name='prod_cat_avail_price_idx'),
            models.Index(fields=['farmer', 'is_available'], name='prod_farmer_avail_idx'),
        ]
    
    def __str__(self):
        return self.name
    
    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(f"{self.name}-{self.farmer.username}") or f"product-{self.farmer_id}"
            max_len = self._meta.get_field('slug').max_length or 50
            candidate = base_slug[:max_len]
            counter = 2
            while Product.objects.filter(slug=candidate).exclude(pk=self.pk).exists():
                suffix = f"-{counter}"
                candidate = f"{base_slug[:max_len - len(suffix)]}{suffix}"
                counter += 1
            self.slug = candidate
        super().save(*args, **kwargs)
    
    @property
    def in_stock(self):
        return self.stock_quantity > 0

    @property
    def is_low_stock(self):
        threshold = int(self.low_stock_threshold or 0)
        return self.stock_quantity > 0 and self.stock_quantity <= threshold
        
    @property
    def active_crop_growth(self):
        if hasattr(self, 'prefetched_active_growth'):
            return self.prefetched_active_growth[0] if self.prefetched_active_growth else None
        return self.crop_growths.exclude(stage='HARVESTED', available_quantity__lte=0).order_by('-expected_harvest_date').first()
        
    @property
    def market_state(self):
        if self.stock_quantity > 0:
            threshold = max(int(self.low_stock_threshold if self.low_stock_threshold is not None else 5), self.minimum_order)
            if self.stock_quantity <= threshold:
                return 'LOW_STOCK'
            return 'AVAILABLE_NOW'
            
        growth = self.active_crop_growth
        if not growth:
            return 'SOLD_OUT'
            
        stage = growth.stage
        if stage == 'NEAR_HARVEST':
            return 'READY_TO_HARVEST'
        elif stage in ['PLANTED', 'GROWING']:
            return 'READY_FOR_PREBOOKING'
            
        return 'SOLD_OUT'

class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='products/')
    is_primary = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-is_primary', 'uploaded_at']
    
    def __str__(self):
        return f"Image for {self.product.name}"

class Review(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='reviews')
    buyer = models.ForeignKey(User, on_delete=models.CASCADE)
    rating = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        unique_together = ('product', 'buyer')
    
    
    def __str__(self):
        return f"Review by {self.buyer.username} for {self.product.name}"


class SavedProduct(models.Model):
    """Stores a Buyer's saved Product entries independently of crop follow alerts."""

    buyer = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='saved_products',
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='saved_by_buyers',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        constraints = [
            models.UniqueConstraint(
                fields=['buyer', 'product'],
                name='uniq_saved_product_buyer_target',
            ),
        ]
        indexes = [
            models.Index(fields=['buyer', '-created_at'], name='saved_prod_buyer_idx'),
        ]

    def __str__(self):
        return f"{self.buyer.username} saved {self.product.name}"


class InventoryAdjustment(models.Model):
    """Audit trail for Farmer stock restocks, manual adjustments, and harvest lot credits."""

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='inventory_adjustments',
    )
    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='inventory_adjustments',
    )
    delta = models.IntegerField()
    previous_stock = models.PositiveIntegerField()
    new_stock = models.PositiveIntegerField()
    reason = models.CharField(max_length=120, blank=True, default='manual_adjustment')
    lot_code = models.CharField(max_length=40, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['product', '-created_at'], name='inv_adj_prod_created_idx'),
        ]

    def __str__(self):
        return f"{self.product.slug} ({self.delta:+d} -> {self.new_stock})"


class MandiPriceBenchmark(models.Model):
    """Reference local agricultural market (Mandi) price records for Buyer/Farmer comparison (P7-MND-01)."""

    commodity_name = models.CharField(max_length=120, db_index=True)
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='mandi_benchmarks',
    )
    market_name = models.CharField(max_length=120)
    state = models.CharField(max_length=80, default='Maharashtra')
    unit = models.CharField(max_length=10, choices=Product.UNIT_CHOICES, default='kg')
    min_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    modal_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    max_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    reference_date = models.DateField(db_index=True)
    source_label = models.CharField(max_length=120, default='Reference Local Benchmark')
    is_active = models.BooleanField(default=True, db_index=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='mandi_benchmarks_created',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-reference_date', 'commodity_name', 'market_name']
        constraints = [
            models.UniqueConstraint(
                fields=['commodity_name', 'market_name', 'unit', 'reference_date'],
                name='uniq_mandi_commodity_market_unit_date',
            ),
        ]
        indexes = [
            models.Index(fields=['is_active', 'unit', '-reference_date'], name='mandi_active_unit_date_idx'),
        ]

    def __str__(self):
        return f"{self.commodity_name} @ {self.market_name} ({self.modal_price}/{self.unit}, {self.reference_date})"


