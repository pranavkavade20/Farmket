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
    def active_crop_growth(self):
        if hasattr(self, 'prefetched_active_growth'):
            return self.prefetched_active_growth[0] if self.prefetched_active_growth else None
        return self.crop_growths.exclude(stage='HARVESTED', available_quantity__lte=0).order_by('-expected_harvest_date').first()
        
    @property
    def market_state(self):
        if self.stock_quantity > 0:
            threshold = max(self.minimum_order * 5, 10) # Dynamic threshold or fixed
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


