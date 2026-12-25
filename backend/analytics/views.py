import logging
from datetime import timedelta

from django.db.models import Avg, Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import is_admin_user
from accounts.services.audit_service import AdminAuditService

from .models import AnalyticsSnapshot, BusinessInsight
from .serializers import (
    AdminUserAnalyticsSerializer,
    AnalyticsSnapshotSerializer,
    BusinessInsightSerializer,
)
from .services import (
    BusinessInsightService,
    DashboardAnalyticsService,
    DemandForecastService,
    IST_TZ,
    get_net_order_revenue_expression,
    get_verified_collected_orders_queryset,
    get_verified_farmer_items_queryset,
)

logger = logging.getLogger(__name__)


class FarmerAnalyticsView(APIView):
    """
    GET /api/analytics/farmer/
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
        from orders.models import OrderItem, Refund

        user = request.user

        if user.user_type != 'farmer':
            return Response({'error': 'Analytics are only available for farmer accounts.'}, status=403)

        # ── KPIs ─────────────────────────────────────────────────────────────
        products = Product.objects.filter(farmer=user)
        total_products = products.count()
        active_products = products.filter(is_available=True).count()
        total_views = products.aggregate(total=Sum('views'))['total'] or 0

        farmer_items = OrderItem.objects.filter(farmer=user)
        verified_delivered_items = get_verified_farmer_items_queryset(farmer_items)

        # Use price * quantity for actual revenue
        revenue_expr = ExpressionWrapper(
            F('price') * F('quantity'),
            output_field=DecimalField(max_digits=14, decimal_places=2),
        )
        gross_order_value = float(
            farmer_items.exclude(order__status='cancelled').aggregate(total=Sum(revenue_expr))['total'] or 0
        )
        total_revenue = float(verified_delivered_items.aggregate(total=Sum(revenue_expr))['total'] or 0)
        refunded_amount = float(
            Refund.objects.filter(order_item__farmer=user, status='processed')
            .aggregate(total=Sum('amount'))['total']
            or 0
        )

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
            verified_delivered_items
            .filter(order__created_at__gte=six_months_ago)
            .annotate(month=TruncMonth('order__created_at'))
            .values('month')
            .annotate(revenue=Sum(revenue_expr))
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
                'collected_revenue': total_revenue,
                'gross_order_value': gross_order_value,
                'refunded_amount': refunded_amount,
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
        from orders.models import Order
        user = request.user

        if user.user_type not in ('buyer', 'admin'):
            return Response({'error': 'Not a buyer account.'}, status=403)

        orders = Order.objects.filter(buyer=user)
        total_orders = orders.count()
        verified_delivered = get_verified_collected_orders_queryset(orders)
        net_spend_expr = get_net_order_revenue_expression()
        total_spent = float(
            verified_delivered.aggregate(total=Sum(net_spend_expr))['total'] or 0
        )
        pending_orders = orders.filter(status__in=['pending', 'processing']).count()

        # Monthly spend trend (verified collected net spend)
        six_months_ago = timezone.now() - timedelta(days=180)
        monthly_spend_qs = (
            verified_delivered.filter(created_at__gte=six_months_ago)
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(total=Sum(net_spend_expr))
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
        from farmket.cache_utils import safe_cache_get, safe_cache_set
        from accounts.models import User, FarmerProfile, BuyerProfile
        from orders.models import Order
        from products.models import Product

        cache_key = 'farmket:public_stats:v1'
        cached = safe_cache_get(cache_key)
        if cached is not None:
            return Response(cached)

        total_farmers = User.objects.filter(user_type='farmer').count()
        verified_farmers = FarmerProfile.objects.filter(
            verification_status='verified',
            user__is_active=True,
        ).count()
        total_buyers = User.objects.filter(user_type='buyer').count()
        total_orders = Order.objects.count()
        completed_orders = Order.objects.filter(status='delivered').count()
        total_products = Product.objects.count()

        # Bounded distinct SQL reads instead of full-table Python scans
        locations = set()
        for loc in (
            FarmerProfile.objects.exclude(location__isnull=True)
            .exclude(location='')
            .values_list('location', flat=True)
            .distinct()[:500]
        ):
            city = loc.split(',')[0].strip() if ',' in loc else loc.strip()
            if city:
                locations.add(city)
        for loc in (
            BuyerProfile.objects.exclude(delivery_address__isnull=True)
            .exclude(delivery_address='')
            .values_list('delivery_address', flat=True)
            .distinct()[:500]
        ):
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

        payload = {
            'total_farmers': total_farmers,
            'verified_farmers': verified_farmers,
            'total_buyers': total_buyers,
            'total_orders': total_orders,
            'completed_orders': completed_orders,
            'total_products': total_products,
            'cities_count': cities_count,
            'partners': partners,
        }
        safe_cache_set(cache_key, payload, timeout=300)
        return Response(payload)


class IsAdminUserType(IsAuthenticated):
    """Allow access only to authenticated platform administrators (is_staff or user_type == 'admin')."""

    def has_permission(self, request, view):
        return bool(super().has_permission(request, view) and is_admin_user(request.user))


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


class AdminBusinessInsightsAPIView(APIView):
    """GET /api/analytics/admin/insights/ — Web Admin-only BusinessInsights & snapshot history."""

    permission_classes = [IsAdminUserType]

    def get(self, request):
        qs = BusinessInsight.objects.all().order_by('-snapshot_date', '-created_at', '-id')
        insight_type = request.query_params.get('insight_type', '').strip()
        if insight_type:
            valid_types = {c[0] for c in BusinessInsight.INSIGHT_TYPES}
            if insight_type not in valid_types:
                raise ValidationError({'insight_type': 'Invalid insight_type filter.'})
            qs = qs.filter(insight_type=insight_type)

        actionable = request.query_params.get('is_actionable', '').strip().lower()
        if actionable:
            if actionable not in ('true', 'false'):
                raise ValidationError({'is_actionable': 'is_actionable must be true or false.'})
            qs = qs.filter(is_actionable=(actionable == 'true'))

        insights = list(qs[:50])
        recent_snapshots = list(AnalyticsSnapshot.objects.order_by('-date')[:30])
        return Response({
            'count': qs.count(),
            'results': BusinessInsightSerializer(insights, many=True).data,
            'snapshots': AnalyticsSnapshotSerializer(recent_snapshots, many=True).data,
        })


class AdminGenerateInsightsAPIView(APIView):
    """POST /api/analytics/admin/insights/generate/ — Idempotent on-demand IST insight generation."""

    permission_classes = [IsAdminUserType]

    def post(self, request):
        ist_today = timezone.localdate(timezone=IST_TZ)
        insights = BusinessInsightService.generate_for_date(ist_today)
        AdminAuditService.record(
            actor=request.user,
            action='analytics.generate_insights',
            target_type='business_insight',
            target_id=0,
            target_label=f'IST {ist_today.isoformat()}',
            reason='Generated daily business insights from verified executive metrics',
            metadata={'snapshot_date': ist_today.isoformat(), 'insight_count': len(insights)},
            request=request,
        )
        return Response(
            {
                'generated_date': ist_today.isoformat(),
                'count': len(insights),
                'results': BusinessInsightSerializer(insights, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class FarmerDemandSignalsView(APIView):
    """GET /api/analytics/farmer/demand-signals/ — Farmer-only local demand & waitlist signals."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.user_type != 'farmer':
            return Response(
                {'error': 'Demand signals are only available for farmer accounts.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(DemandForecastService.get_farmer_demand_signals(request.user))


class AdminDemandOverviewAPIView(APIView):
    """GET /api/analytics/admin/demand-overview/ — Web Admin supply vs. waitlist demand summary."""

    permission_classes = [IsAdminUserType]

    def get(self, request):
        return Response(DemandForecastService.get_admin_demand_overview())
