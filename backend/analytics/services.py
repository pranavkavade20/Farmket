import csv
import io
from datetime import timedelta, date
from decimal import Decimal
from django.utils import timezone
from django.db.models import Count, DecimalField, Exists, ExpressionWrapper, OuterRef, Sum, Avg, Q, F, Value
from django.db.models.functions import Greatest, TruncMonth, TruncDay
from accounts.models import User
from products.models import Product, Category
from orders.models import Order, OrderItem
from analytics.models import AnalyticsSnapshot, BusinessInsight


VERIFIED_REVENUE_PAYMENT_STATUSES = ('paid', 'partially_refunded')


def get_net_order_revenue_expression():
    """Return non-negative net collected revenue expression (total_amount - refunded_amount)."""
    return Greatest(
        ExpressionWrapper(
            F('total_amount') - F('refunded_amount'),
            output_field=DecimalField(max_digits=14, decimal_places=2),
        ),
        Value(Decimal('0.00'), output_field=DecimalField(max_digits=14, decimal_places=2)),
    )


def get_verified_collected_orders_queryset(orders_qs):
    """Filter orders to delivered orders with verified digital payment or explicitly confirmed COD collection."""
    uncollected_cod_items = OrderItem.objects.filter(
        order=OuterRef('pk'),
        cod_collected=False,
    ).exclude(status='cancelled')
    return (
        orders_qs.filter(
            status='delivered',
            payment_status__in=VERIFIED_REVENUE_PAYMENT_STATUSES,
        )
        .filter(
            Q(payment_method__in=('online', 'upi'))
            | (Q(payment_method='cod') & ~Exists(uncollected_cod_items))
        )
    )


def get_verified_farmer_items_queryset(items_qs):
    """Filter farmer OrderItems to delivered items with verified digital payment or explicit COD cash collection."""
    return (
        items_qs.filter(status='delivered')
        .filter(
            Q(
                order__payment_method__in=('online', 'upi'),
                order__payment_status__in=VERIFIED_REVENUE_PAYMENT_STATUSES,
            )
            | Q(order__payment_method='cod', cod_collected=True)
        )
        .exclude(
            order__payment_status__in=(
                'unpaid',
                'legacy_unverified',
                'pending_payment',
                'failed',
                'cancelled',
                'refunded',
            )
        )
    )


class DashboardAnalyticsService:
    @staticmethod
    def get_executive_overview():
        now = timezone.now()
        thirty_days_ago = now - timedelta(days=30)
        
        # Calculate current metrics
        total_farmers = User.objects.filter(user_type='farmer').count()
        total_buyers = User.objects.filter(user_type='buyer').count()
        total_products = Product.objects.count()
        total_orders = Order.objects.count()

        net_revenue_expr = get_net_order_revenue_expression()
        verified_delivered = get_verified_collected_orders_queryset(Order.objects.all())
        revenue_dict = verified_delivered.aggregate(total=Sum(net_revenue_expr))
        total_revenue = float(revenue_dict['total'] or 0)
        gross_order_value = float(
            Order.objects.exclude(status='cancelled').aggregate(total=Sum('total_amount'))['total'] or 0
        )
        refunded_amount = float(
            Order.objects.aggregate(total=Sum('refunded_amount'))['total'] or 0
        )
        
        # New in last 30 days
        new_farmers = User.objects.filter(user_type='farmer', created_at__gte=thirty_days_ago).count()
        new_buyers = User.objects.filter(user_type='buyer', created_at__gte=thirty_days_ago).count()
        new_products = Product.objects.filter(created_at__gte=thirty_days_ago).count()
        
        active_users = User.objects.filter(last_login__gte=now - timedelta(days=7)).count()
        
        # Trends data for the chart (last 30 days snapshot data)
        snapshots = AnalyticsSnapshot.objects.order_by('-date')[:30]
        revenue_trend = []
        user_trend = []
        
        for snap in reversed(snapshots):
            revenue_trend.append({
                'date': snap.date.strftime('%b %d'),
                'revenue': float(snap.total_revenue)
            })
            user_trend.append({
                'date': snap.date.strftime('%b %d'),
                'farmers': snap.total_farmers,
                'buyers': snap.total_buyers
            })
            
        # In case we don't have snapshot data yet, generate dummy/empty or calculate current
        if not snapshots:
            revenue_trend = [{'date': now.strftime('%b %d'), 'revenue': total_revenue}]
            user_trend = [{'date': now.strftime('%b %d'), 'farmers': total_farmers, 'buyers': total_buyers}]
            
        return {
            'kpis': {
                'total_farmers': total_farmers,
                'total_buyers': total_buyers,
                'total_products': total_products,
                'total_orders': total_orders,
                'total_revenue': total_revenue,
                'collected_revenue': total_revenue,
                'gross_order_value': gross_order_value,
                'refunded_amount': refunded_amount,
                'new_farmers_month': new_farmers,
                'new_buyers_month': new_buyers,
                'new_products_month': new_products,
                'active_users': active_users,
            },
            'revenue_trend': revenue_trend,
            'user_trend': user_trend
        }

    @staticmethod
    def get_user_analytics():
        now = timezone.now()
        seven_days_ago = now - timedelta(days=7)
        thirty_days_ago = now - timedelta(days=30)
        six_months_ago = now - timedelta(days=180)

        user_growth_qs = (
            User.objects.filter(
                created_at__gte=six_months_ago,
                user_type__in=('farmer', 'buyer'),
            )
            .annotate(month=TruncMonth('created_at'))
            .values('month', 'user_type')
            .annotate(count=Count('id'))
            .order_by('month')
        )

        growth_data = {}
        for item in user_growth_qs:
            month_dt = item['month']
            if month_dt is None:
                continue
            month_key = month_dt.strftime('%Y-%m')
            if month_key not in growth_data:
                growth_data[month_key] = {
                    'month': month_dt.strftime('%b %Y'),
                    'farmer': 0,
                    'buyer': 0,
                }
            user_type = item['user_type']
            if user_type in ('farmer', 'buyer'):
                growth_data[month_key][user_type] = item['count']

        counts = User.objects.aggregate(
            total_farmers=Count('id', filter=Q(user_type='farmer')),
            total_buyers=Count('id', filter=Q(user_type='buyer')),
            new_farmers_month=Count(
                'id',
                filter=Q(user_type='farmer', created_at__gte=thirty_days_ago),
            ),
            new_buyers_month=Count(
                'id',
                filter=Q(user_type='buyer', created_at__gte=thirty_days_ago),
            ),
            active_users=Count(
                'id',
                filter=Q(last_login__gte=seven_days_ago),
            ),
        )

        return {
            'user_growth': list(growth_data.values()),
            'total_farmers': counts['total_farmers'] or 0,
            'total_buyers': counts['total_buyers'] or 0,
            'new_farmers_month': counts['new_farmers_month'] or 0,
            'new_buyers_month': counts['new_buyers_month'] or 0,
            'active_users': counts['active_users'] or 0,
        }

    @staticmethod
    def get_marketplace_analytics():
        # Order status distribution
        order_status = list(Order.objects.values('status').annotate(count=Count('id')))
        
        # Top categories
        categories = list(Product.objects.values('category__name').annotate(count=Count('id')).order_by('-count')[:6])
        
        total_orders = Order.objects.count()
        delivered_orders = Order.objects.filter(status='delivered').count()
        pending_orders = Order.objects.filter(status='pending').count()
        net_revenue_expr = get_net_order_revenue_expression()
        revenue_dict = get_verified_collected_orders_queryset(Order.objects.all()).aggregate(
            total=Sum(net_revenue_expr)
        )
        total_revenue = float(revenue_dict['total'] or 0)
        gross_order_value = float(
            Order.objects.exclude(status='cancelled').aggregate(total=Sum('total_amount'))['total'] or 0
        )
        refunded_amount = float(
            Order.objects.aggregate(total=Sum('refunded_amount'))['total'] or 0
        )
        
        return {
            'order_status': order_status,
            'top_categories': [{'name': c['category__name'] or 'General', 'value': c['count']} for c in categories],
            'total_orders': total_orders,
            'delivered_orders': delivered_orders,
            'pending_orders': pending_orders,
            'total_revenue': total_revenue,
            'collected_revenue': total_revenue,
            'gross_order_value': gross_order_value,
            'refunded_amount': refunded_amount,
        }

    @staticmethod
    def get_crop_analytics():
        # Top crops listed
        top_crops = list(Product.objects.values('name').annotate(count=Count('id')).order_by('-count')[:10])
        
        harvests_list = []
        total_tracked = 0
        try:
            from crops.models import CropGrowth
            total_tracked = CropGrowth.objects.count()
            upcoming_growths = CropGrowth.objects.filter(
                expected_harvest_date__gte=timezone.now().date()
            ).select_related('farmer', 'product').order_by('expected_harvest_date')[:15]
            
            for h in upcoming_growths:
                harvests_list.append({
                    'id': h.id,
                    'product': h.product.name if h.product else 'Agricultural Produce',
                    'farmer': h.farmer.get_full_name() or h.farmer.username,
                    'expected_date': h.expected_harvest_date.strftime('%Y-%m-%d'),
                    'stage': h.stage,
                    'expected_quantity': float(h.expected_quantity or 0),
                    'available_quantity': float(h.available_quantity or 0),
                    'organic': h.organic
                })
        except Exception:
            pass
            
        return {
            'top_crops': [{'name': c['name'], 'count': c['count']} for c in top_crops],
            'upcoming_harvests': harvests_list,
            'total_tracked_crops': total_tracked,
        }

    @staticmethod
    def export_csv_report(model_name):
        output = io.StringIO()
        writer = csv.writer(output)
        
        if model_name == 'users':
            writer.writerow(['ID', 'Username', 'Email', 'Type', 'Joined'])
            for user in User.objects.all().values_list('id', 'username', 'email', 'user_type', 'created_at'):
                writer.writerow(user)
        elif model_name == 'orders':
            writer.writerow([
                'ID', 'Order Number', 'Total Amount', 'Refunded Amount',
                'Status', 'Payment Method', 'Payment Status', 'Date',
            ])
            for order in Order.objects.all().values_list(
                'id', 'order_number', 'total_amount', 'refunded_amount',
                'status', 'payment_method', 'payment_status', 'created_at',
            ):
                writer.writerow(order)
                
        return output.getvalue()
