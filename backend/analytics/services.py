import csv
import io
from datetime import datetime, time, timedelta, date
from decimal import Decimal
from zoneinfo import ZoneInfo
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.db.models import Count, DecimalField, Exists, ExpressionWrapper, OuterRef, Sum, Q, F, Value
from django.db.models.functions import Greatest, TruncMonth
from accounts.models import FarmerProfile, User
from products.models import Product
from orders.models import Order, OrderItem, Refund
from analytics.models import AnalyticsSnapshot, BusinessInsight

IST_TZ = ZoneInfo('Asia/Kolkata')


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
        snapshots = list(AnalyticsSnapshot.objects.order_by('-date')[:30])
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
            
        # In case we don't have snapshot data yet, fall back to current verified aggregates
        if not snapshots:
            revenue_trend = [{'date': now.strftime('%b %d'), 'revenue': total_revenue}]
            user_trend = [{'date': now.strftime('%b %d'), 'farmers': total_farmers, 'buyers': total_buyers}]

        from analytics.serializers import AnalyticsSnapshotSerializer, BusinessInsightSerializer

        latest_insights = BusinessInsight.objects.order_by('-snapshot_date', '-created_at', '-id')[:8]
        snapshot_count = AnalyticsSnapshot.objects.count()
        latest_snap = snapshots[0] if snapshots else None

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
            'user_trend': user_trend,
            'snapshot_summary': {
                'count': snapshot_count,
                'latest_date': latest_snap.date.isoformat() if latest_snap else None,
                'recent_snapshots': AnalyticsSnapshotSerializer(snapshots[:7], many=True).data,
            },
            'insights': BusinessInsightSerializer(latest_insights, many=True).data,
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


class BusinessInsightService:
    """
    Generates idempotent, verifiable Admin BusinessInsights from real database activity
    using Asia/Kolkata calendar boundaries and verified-collected-revenue rules.
    """

    @staticmethod
    def generate_for_date(target_date: date | None = None) -> list[BusinessInsight]:
        ist_date = target_date or timezone.localdate(timezone=IST_TZ)
        end_dt = datetime.combine(ist_date + timedelta(days=1), time.min, tzinfo=IST_TZ)
        curr_start = end_dt - timedelta(days=7)
        prev_start = end_dt - timedelta(days=14)
        month_start = end_dt - timedelta(days=30)

        net_revenue_expr = get_net_order_revenue_expression()
        curr_orders = Order.objects.filter(created_at__gte=curr_start, created_at__lt=end_dt)
        prev_orders = Order.objects.filter(created_at__gte=prev_start, created_at__lt=curr_start)

        curr_rev = float(
            get_verified_collected_orders_queryset(curr_orders)
            .aggregate(total=Sum(net_revenue_expr))['total']
            or 0
        )
        prev_rev = float(
            get_verified_collected_orders_queryset(prev_orders)
            .aggregate(total=Sum(net_revenue_expr))['total']
            or 0
        )
        refund_curr = float(
            Refund.objects.filter(
                status='processed',
                created_at__gte=curr_start,
                created_at__lt=end_dt,
            ).aggregate(total=Sum('amount'))['total']
            or 0
        )

        candidates: list[dict] = []

        # 1. Revenue Velocity (strictly verified collected revenue, excluding legacy_unverified/uncollected COD/refunded)
        if curr_rev > 0 or prev_rev > 0 or refund_curr > 0:
            if prev_rev > 0:
                pct_change = round(((curr_rev - prev_rev) / prev_rev) * 100.0, 1)
                direction = 'up' if pct_change >= 0 else 'down'
                rev_msg = (
                    f"Trailing 7-day verified collected revenue is INR {curr_rev:,.2f} "
                    f"({direction} {abs(pct_change)}% vs INR {prev_rev:,.2f} in the prior 7 days)."
                )
                is_rev_actionable = pct_change <= -20.0
            elif curr_rev > 0:
                pct_change = None
                rev_msg = (
                    f"Trailing 7-day verified collected revenue reached INR {curr_rev:,.2f} "
                    f"(no verified revenue recorded in the prior 7-day window)."
                )
                is_rev_actionable = False
            else:
                pct_change = None
                rev_msg = (
                    f"No verified revenue was collected in the past 7 days "
                    f"(prior 7 days: INR {prev_rev:,.2f}; processed refunds: INR {refund_curr:,.2f})."
                )
                is_rev_actionable = True

            if refund_curr > 0 and curr_rev > 0:
                refund_ratio = refund_curr / curr_rev
                rev_msg += f" Processed refunds over the past 7 days totaled INR {refund_curr:,.2f}."
                if refund_ratio > 0.15:
                    is_rev_actionable = True

            candidates.append({
                'insight_key': 'revenue_velocity_7d',
                'insight_type': 'revenue',
                'title': 'Verified Collected Revenue Velocity',
                'message': rev_msg,
                'is_actionable': is_rev_actionable,
                'metadata': {
                    'current_7d_revenue': round(curr_rev, 2),
                    'previous_7d_revenue': round(prev_rev, 2),
                    'processed_refunds_7d': round(refund_curr, 2),
                    'pct_change': pct_change,
                },
            })

        # 2. Failed Gateway Refunds requiring Admin Retry
        failed_refunds_qs = Refund.objects.filter(status='failed', created_at__lt=end_dt)
        failed_refund_agg = failed_refunds_qs.aggregate(total=Sum('amount'), cnt=Count('id'))
        failed_refund_count = int(failed_refund_agg['cnt'] or 0)
        failed_refund_total = float(failed_refund_agg['total'] or 0)
        if failed_refund_count > 0:
            candidates.append({
                'insight_key': 'operations_failed_refunds',
                'insight_type': 'operations',
                'title': 'Failed Refunds Requiring Admin Retry',
                'message': (
                    f"{failed_refund_count} refund(s) totaling INR {failed_refund_total:,.2f} "
                    f"are in failed status and require gateway retry from Orders & Refunds."
                ),
                'is_actionable': True,
                'metadata': {
                    'failed_refund_count': failed_refund_count,
                    'failed_refund_total': round(failed_refund_total, 2),
                },
            })

        # 3. Delivered COD Orders Pending Cash Collection Confirmation
        uncollected_cod_count = (
            Order.objects.filter(
                payment_method='cod',
                status='delivered',
                created_at__lt=end_dt,
                items__cod_collected=False,
            )
            .exclude(items__status='cancelled')
            .distinct()
            .count()
        )
        if uncollected_cod_count > 0:
            candidates.append({
                'insight_key': 'operations_uncollected_cod',
                'insight_type': 'operations',
                'title': 'Delivered COD Awaiting Cash Collection',
                'message': (
                    f"{uncollected_cod_count} delivered COD order(s) have unconfirmed cash collection "
                    f"and are excluded from collected revenue until confirmed by the farmer or Admin."
                ),
                'is_actionable': True,
                'metadata': {'uncollected_cod_orders': uncollected_cod_count},
            })

        # 4. Pending Farmer Verifications
        pending_farmers = FarmerProfile.objects.filter(
            verification_status='pending',
            user__is_active=True,
            user__created_at__lt=end_dt,
        ).count()
        if pending_farmers > 0:
            candidates.append({
                'insight_key': 'operations_pending_farmer_verification',
                'insight_type': 'operations',
                'title': 'Farmer Verification Queue Backlog',
                'message': (
                    f"{pending_farmers} active farmer storefront(s) are pending Admin producer verification."
                ),
                'is_actionable': True,
                'metadata': {'pending_farmer_profiles': pending_farmers},
            })

        # 5. Supply Alert: Zero-Stock Active Listings
        out_of_stock_count = Product.objects.filter(
            is_available=True,
            stock_quantity=0,
            created_at__lt=end_dt,
        ).count()
        if out_of_stock_count > 0:
            candidates.append({
                'insight_key': 'supply_out_of_stock_listings',
                'insight_type': 'supply',
                'title': 'Active Listings With Zero Stock',
                'message': (
                    f"{out_of_stock_count} active product listing(s) currently have zero ready stock available."
                ),
                'is_actionable': True,
                'metadata': {'out_of_stock_products': out_of_stock_count},
            })

        # 6. Supply Waitlist Demand
        from crops.models import Waitlist

        wl_agg = Waitlist.objects.filter(notified=False, created_at__lt=end_dt).aggregate(
            cnt=Count('id'),
            qty=Sum('quantity'),
        )
        wl_count = int(wl_agg['cnt'] or 0)
        wl_qty = float(wl_agg['qty'] or 0)
        if wl_count > 0:
            candidates.append({
                'insight_key': 'supply_waitlist_demand',
                'insight_type': 'supply',
                'title': 'Unfulfilled Crop Waitlist Demand',
                'message': (
                    f"{wl_count} buyer waitlist entry/entries ({wl_qty:g} units requested) "
                    f"are waiting for upcoming harvest capacity."
                ),
                'is_actionable': True,
                'metadata': {'waitlist_entries': wl_count, 'quantity_requested': wl_qty},
            })

        # 7. Demand Leader (Trailing 30 Days Non-Cancelled OrderItems)
        top_category = (
            OrderItem.objects.filter(
                order__created_at__gte=month_start,
                order__created_at__lt=end_dt,
                product__category__isnull=False,
            )
            .exclude(order__status='cancelled')
            .exclude(status='cancelled')
            .values('product__category__name')
            .annotate(orders_cnt=Count('order_id', distinct=True), units_cnt=Sum('quantity'))
            .order_by('-orders_cnt', '-units_cnt')
            .first()
        )
        if top_category:
            cat_name = top_category['product__category__name']
            orders_cnt = int(top_category['orders_cnt'] or 0)
            units_cnt = int(top_category['units_cnt'] or 0)
            candidates.append({
                'insight_key': 'demand_top_category_30d',
                'insight_type': 'demand',
                'title': 'Leading Demand Category (30 Days)',
                'message': (
                    f'"{cat_name}" leads 30-day marketplace demand with {orders_cnt} order(s) '
                    f'and {units_cnt} total unit(s) ordered.'
                ),
                'is_actionable': False,
                'metadata': {
                    'category_name': cat_name,
                    'order_count': orders_cnt,
                    'units_ordered': units_cnt,
                },
            })

        # 8. Weekly User Acquisition (Trailing 7 Days)
        new_farmers_7d = User.objects.filter(
            user_type='farmer',
            is_active=True,
            created_at__gte=curr_start,
            created_at__lt=end_dt,
        ).count()
        new_buyers_7d = User.objects.filter(
            user_type='buyer',
            is_active=True,
            created_at__gte=curr_start,
            created_at__lt=end_dt,
        ).count()
        if (new_farmers_7d + new_buyers_7d) > 0:
            candidates.append({
                'insight_key': 'user_growth_weekly',
                'insight_type': 'user',
                'title': '7-Day User Onboarding Velocity',
                'message': (
                    f"{new_farmers_7d} new farmer(s) and {new_buyers_7d} new buyer(s) "
                    f"joined the platform in the trailing 7 days."
                ),
                'is_actionable': False,
                'metadata': {
                    'new_farmers_7d': new_farmers_7d,
                    'new_buyers_7d': new_buyers_7d,
                },
            })

        # Persist idempotently inside atomic transaction using locked per-day rows
        persisted: list[BusinessInsight] = []
        active_keys = {item['insight_key'] for item in candidates}
        with transaction.atomic():
            existing_rows = {
                row.insight_key: row
                for row in BusinessInsight.objects.select_for_update().filter(
                    snapshot_date=ist_date,
                    insight_key__isnull=False,
                )
            }
            # Remove resolved same-day generated keys that no longer trigger
            stale_ids = [
                row.id for key, row in existing_rows.items() if key not in active_keys
            ]
            if stale_ids:
                BusinessInsight.objects.filter(id__in=stale_ids).delete()

            for item in candidates:
                key = item['insight_key']
                existing = existing_rows.get(key)
                if existing is not None:
                    existing.insight_type = item['insight_type']
                    existing.title = item['title']
                    existing.message = item['message']
                    existing.is_actionable = item['is_actionable']
                    existing.metadata = item['metadata']
                    existing.save(
                        update_fields=[
                            'insight_type',
                            'title',
                            'message',
                            'is_actionable',
                            'metadata',
                            'updated_at',
                        ]
                    )
                    persisted.append(existing)
                else:
                    try:
                        with transaction.atomic():
                            obj, _ = BusinessInsight.objects.get_or_create(
                                snapshot_date=ist_date,
                                insight_key=key,
                                defaults={
                                    'insight_type': item['insight_type'],
                                    'title': item['title'],
                                    'message': item['message'],
                                    'is_actionable': item['is_actionable'],
                                    'metadata': item['metadata'],
                                },
                            )
                    except IntegrityError:
                        obj = BusinessInsight.objects.get(
                            snapshot_date=ist_date,
                            insight_key=key,
                        )
                    persisted.append(obj)

        return persisted
