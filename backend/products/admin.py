from django.contrib import admin
from .models import Category, InventoryAdjustment, MandiPriceBenchmark, Product, ProductImage, Review, SavedProduct

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'slug', 'is_active']
    prepopulated_fields = {'slug': ('name',)}
    search_fields = ['name']
    list_filter = ['is_active']

class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['name', 'farmer', 'category', 'price', 'stock_quantity', 'is_available', 'created_at']
    list_editable = ['is_available', 'stock_quantity', 'price']
    list_filter = ['is_available', 'is_organic', 'category', 'created_at']
    search_fields = ['name', 'description', 'farmer__username']
    prepopulated_fields = {'slug': ('name',)}
    autocomplete_fields = ['farmer', 'category']
    inlines = [ProductImageInline]
    date_hierarchy = 'created_at'
    list_per_page = 50

@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ['product', 'buyer', 'rating', 'created_at']
    list_filter = ['rating', 'created_at']
    search_fields = ['product__name', 'buyer__username', 'comment']
    autocomplete_fields = ['product', 'buyer']
    readonly_fields = ['created_at']
    date_hierarchy = 'created_at'


@admin.register(SavedProduct)
class SavedProductAdmin(admin.ModelAdmin):
    list_display = ['buyer', 'product', 'created_at']
    search_fields = ['buyer__username', 'buyer__email', 'product__name']
    autocomplete_fields = ['buyer', 'product']
    readonly_fields = ['created_at']


@admin.register(InventoryAdjustment)
class InventoryAdjustmentAdmin(admin.ModelAdmin):
    list_display = ['product', 'delta', 'previous_stock', 'new_stock', 'reason', 'lot_code', 'actor', 'created_at']
    list_filter = ['reason', 'created_at']
    search_fields = ['product__name', 'product__slug', 'lot_code', 'reason']
    readonly_fields = ['product', 'actor', 'delta', 'previous_stock', 'new_stock', 'reason', 'lot_code', 'created_at']


@admin.register(MandiPriceBenchmark)
class MandiPriceBenchmarkAdmin(admin.ModelAdmin):
    list_display = ['commodity_name', 'market_name', 'unit', 'modal_price', 'reference_date', 'source_label', 'is_active']
    list_filter = ['is_active', 'unit', 'state', 'reference_date']
    search_fields = ['commodity_name', 'market_name', 'source_label']