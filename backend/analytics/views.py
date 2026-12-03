import logging
from datetime import timedelta

from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework.exceptions import APIException
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import AdminUserAnalyticsSerializer
from .services import DashboardAnalyticsService

logger = logging.getLogger(__name__)


class FarmerAnalyticsView(APIView):
    """
    GET /api/v1/analytics/farmer/
    Returns comprehensive analytics for farmer accounts:
    - KPIs (total revenue, total orders, active products, avg rating)
    - Monthly revenue trend (last 6 months)
    - Top products by views
    - Products by category
    - Recent orders
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from products.models import Product
        from orders.models import Order, OrderItem

        user = request.user

        if user.user_type != 'farmer':
            return Response({'error': 'Analytics are only available for farmer accounts.'}, status=403)

        # ── KPIs ─────────────────────────────────────────────────────────────
        products = Product.objects.filter(farmer=user)
        total_products = products.count()
        active_products = products.filter(is_available=True).count()
        total_views = products.aggregate(total=Sum('views'))['total'] or 0

        farmer_items = OrderItem.objects.filter(farmer=user)
        delivered_items = farmer_items.filter(status='delivered')

        # Use price * quantity for actual revenue
        total_revenue = sum(float(item.subtotal) for item in delivered_items)

        total_orders = farmer_items.values('order').distinct().count()
        pending_orders = farmer_items.filter(status='pending').values('order').distinct().count()

        # Average rating across all products
        from products.models import Review
        reviews = Review.objects.filter(product__farmer=user)
        avg_rating = reviews.aggregate(avg=Avg('rating'))['avg'] or 0
        total_reviews = reviews.count()

        # ── Monthly revenue trend (last 6 months) ────────────────────────────
        six_months_ago = timezone.now() - timedelta(days=180)
        monthly_revenue_qs = (
            OrderItem.objects
            .filter(farmer=user, status='delivered', order__created_at__gte=six_months_ago)
            .annotate(month=TruncMonth('order__created_at'))
            .values('month')
            .annotate(revenue=Sum('price'))
            .order_by('month')
        )
        # Build a map for the last 6 calendar months
        revenue_by_month = {
            item['month'].strftime('%Y-%m'): float(item['revenue'] or 0)
            for item in monthly_revenue_qs
        }
        revenue_trend = []
        now = timezone.now()
        for i in range(5, -1, -1):
            month_date = (now - timedelta(days=30 * i)).replace(day=1)
            key = month_date.strftime('%Y-%m')
            label = month_date.strftime('%b')
            revenue_trend.append({'month': label, 'revenue': revenue_by_month.get(key, 0)})

        # ── Monthly orders trend ──────────────────────────────────────────────
        monthly_orders_qs = (
            OrderItem.objects
            .filter(farmer=user, order__created_at__gte=six_months_ago)
            .annotate(month=TruncMonth('order__created_at'))
            .values('month')
            .annotate(count=Count('order', distinct=True))
            .order_by('month')
        )
        orders_by_month = {
            item['month'].strftime('%Y-%m'): item['count']
            for item in monthly_orders_qs
        }
        orders_trend = []
        for i in range(5, -1, -1):
            month_date = (now - timedelta(days=30 * i)).replace(day=1)
            key = month_date.strftime('%Y-%m')
            label = month_date.strftime('%b')
            orders_trend.append({'month': label, 'orders': orders_by_month.get(key, 0)})

        # ── Top products by views ─────────────────────────────────────────────
        top_products = list(
            products.order_by('-views')[:5].values('name', 'views', 'price', 'stock_quantity', 'is_available')
        )

        # ── Products by category ──────────────────────────────────────────────
        category_dist = list(
            products.values('category__name')
            .annotate(count=Count('id'))
            .order_by('-count')
        )
        category_data = [
            {'name': item['category__name'] or 'Uncategorized', 'value': item['count']}
            for item in category_dist
        ]

        # ── Recent 5 orders ───────────────────────────────────────────────────
        recent_order_ids = (
            farmer_items.values('order')
            .distinct()
            .order_by('-order__created_at')[:5]
        )
        recent_orders = []
        for item in recent_order_ids:
            from orders.models import Order as OrderModel
            try:
                order = OrderModel.objects.get(id=item['order'])
                recent_orders.append({
                    'id': order.id,
                    'order_number': order.order_number,
                    'status': order.status,
                    'total_amount': str(order.total_amount),
                    'created_at': order.created_at.isoformat(),
                })
            except OrderModel.DoesNotExist:
                pass

        return Response({
            'kpis': {
                'total_revenue': total_revenue,
                'total_orders': total_orders,
                'pending_orders': pending_orders,
                'total_products': total_products,
                'active_products': active_products,
                'total_views': total_views,
                'avg_rating': round(float(avg_rating), 1),
                'total_reviews': total_reviews,
            },
            'revenue_trend': revenue_trend,
            'orders_trend': orders_trend,
            'top_products': top_products,
            'category_distribution': category_data,
            'recent_orders': recent_orders,
        })


class BuyerAnalyticsView(APIView):
    """
    GET /api/v1/analytics/buyer/
    Returns purchase analytics for buyer accounts.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from orders.models import Order, OrderItem
        user = request.user

        if user.user_type not in ('buyer', 'admin'):
            return Response({'error': 'Not a buyer account.'}, status=403)

        orders = Order.objects.filter(buyer=user)
        total_orders = orders.count()
        total_spent = sum(float(o.total_amount) for o in orders.filter(status='delivered'))
        pending_orders = orders.filter(status__in=['pending', 'processing']).count()

        # Monthly spend trend
        six_months_ago = timezone.now() - timedelta(days=180)
        monthly_spend_qs = (
            orders.filter(status='delivered', created_at__gte=six_months_ago)
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(total=Sum('total_amount'))
            .order_by('month')
        )
        spend_by_month = {
            item['month'].strftime('%Y-%m'): float(item['total'] or 0)
            for item in monthly_spend_qs
        }
        now = timezone.now()
        spend_trend = []
        for i in range(5, -1, -1):
            month_date = (now - timedelta(days=30 * i)).replace(day=1)
            key = month_date.strftime('%Y-%m')
            label = month_date.strftime('%b')
            spend_trend.append({'month': label, 'spent': spend_by_month.get(key, 0)})

        return Response({
            'kpis': {
                'total_orders': total_orders,
                'pending_orders': pending_orders,
                'total_spent': total_spent,
            },
            'spend_trend': spend_trend,
        })


class PublicPlatformStatsView(APIView):
    """
    GET /api/analytics/platform-stats/
    Public endpoint returning real-time platform statistics for social proof sections:
    - Farmers count (total and verified)
    - Buyers count
    - Orders count (total and completed)
    - Products count
    - Cities / geographical regions covered
    - Community partner / farm / business names for marquee display
    """
    permission_classes = [AllowAny]

    def get(self, request):
        from accounts.models import User, FarmerProfile, BuyerProfile
        from orders.models import Order
        from products.models import Product

        total_farmers = User.objects.filter(user_type='farmer').count()
        verified_farmers = User.objects.filter(user_type='farmer', is_verified=True).count()
        total_buyers = User.objects.filter(user_type='buyer').count()
        total_orders = Order.objects.count()
        completed_orders = Order.objects.filter(status='delivered').count()
        total_products = Product.objects.count()

        # Extract unique cities/locations from farmer profiles and buyer delivery addresses
        locations = set()
        for loc in FarmerProfile.objects.exclude(location__isnull=True).exclude(location='').values_list('location', flat=True):
            city = loc.split(',')[0].strip() if ',' in loc else loc.strip()
            if city:
                locations.add(city)
        for loc in BuyerProfile.objects.exclude(delivery_address__isnull=True).exclude(delivery_address='').values_list('delivery_address', flat=True):
            city = loc.split(',')[0].strip() if ',' in loc else loc.strip()
            if city:
                locations.add(city)

        cities_count = len(locations)

        # Community partner names (real farm names and buyer enterprise names)
        farms = list(FarmerProfile.objects.exclude(farm_name__isnull=True).exclude(farm_name='').values_list('farm_name', flat=True)[:10])
        buyers = list(BuyerProfile.objects.exclude(company_name__isnull=True).exclude(company_name='').values_list('company_name', flat=True)[:10])

        partners = farms + buyers
        # Fallback default names if database has few or no partner names
        if len(partners) < 4:
            fallback = ["AgriTech India", "Kisan Connect", "FarmFresh", "GreenHarvest", "EcoFoods", "AgroTrade", "BharatFarms", "NatureBasket"]
            for f in fallback:
                if f not in partners:
                    partners.append(f)

        return Response({
            'total_farmers': total_farmers,
            'verified_farmers': verified_farmers,
            'total_buyers': total_buyers,
            'total_orders': total_orders,
            'completed_orders': completed_orders,
            'total_products': total_products,
            'cities_count': cities_count,
            'partners': partners,
        })


class IsAdminUserType(IsAuthenticated):
    """Allow access only to authenticated users whose user_type is 'admin'."""

    def has_permission(self, request, view):
        is_authenticated = super().has_permission(request, view)
        return bool(is_authenticated and getattr(request.user, 'user_type', None) == 'admin')


class AdminExecutiveOverviewAPIView(APIView):
    permission_classes = [IsAdminUserType]

    def get(self, request):
        data = DashboardAnalyticsService.get_executive_overview()
        return Response(data)


class AdminUserAnalyticsAPIView(APIView):
    """
    GET /api/analytics/admin/users/
    Returns user growth cohorts, role totals, 30-day onboarding counts, and 7-day active users.
    """

    permission_classes = [IsAdminUserType]

    @extend_schema(
        tags=['Analytics'],
        summary='Admin User Analytics',
        description=(
            'Retrieve monthly farmer/buyer growth cohorts over the past 6 months, '
            'total role counts, 30-day registrations, and 7-day active users.'
        ),
        responses={
            200: AdminUserAnalyticsSerializer,
            401: OpenApiResponse(description='Authentication credentials were not provided or are invalid.'),
            403: OpenApiResponse(description='Admin user privileges are required.'),
        },
    )
    def get(self, request):
        try:
            data = DashboardAnalyticsService.get_user_analytics()
        except Exception as exc:
            logger.exception('Failed to generate admin user analytics')
            raise APIException('Unable to load user analytics data.') from exc

        serializer = AdminUserAnalyticsSerializer(data)
        return Response(serializer.data)

class AdminMarketplaceAnalyticsAPIView(APIView):
    permission_classes = [IsAdminUserType]

    def get(self, request):
        data = DashboardAnalyticsService.get_marketplace_analytics()
        return Response(data)

class AdminCropAnalyticsAPIView(APIView):
    permission_classes = [IsAdminUserType]

    def get(self, request):
        data = DashboardAnalyticsService.get_crop_analytics()
        return Response(data)

class AdminExportReportAPIView(APIView):
    permission_classes = [IsAdminUserType]

    def get(self, request):
        model_name = request.query_params.get('type', 'users')
        csv_data = DashboardAnalyticsService.export_csv_report(model_name)
        
        response = HttpResponse(csv_data, content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{model_name}_report.csv"'
        return response
