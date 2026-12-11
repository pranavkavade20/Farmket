from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from celery import shared_task
from django.db import IntegrityError, OperationalError, transaction
from django.db.models import Sum
from django.utils import timezone

from accounts.models import User
from orders.models import Order
from products.models import Product
from .models import AnalyticsSnapshot
from .services import (
    BusinessInsightService,
    get_net_order_revenue_expression,
    get_verified_collected_orders_queryset,
)

IST_TZ = ZoneInfo('Asia/Kolkata')


@shared_task(bind=True, autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
def generate_daily_snapshot(self):
    """
    Create an idempotent daily platform snapshot covering the previous Asia/Kolkata calendar day.
    """
    ist_today = timezone.localdate(timezone=IST_TZ)
    target_date = ist_today - timedelta(days=1)
    cutoff = datetime.combine(ist_today, time.min, tzinfo=IST_TZ)

    with transaction.atomic():
        if AnalyticsSnapshot.objects.select_for_update().filter(date=target_date).exists():
            created = False
        else:
            total_farmers = User.objects.filter(user_type='farmer', created_at__lt=cutoff).count()
            total_buyers = User.objects.filter(user_type='buyer', created_at__lt=cutoff).count()
            active_users = User.objects.filter(
                last_login__gte=cutoff - timedelta(days=7),
                last_login__lt=cutoff,
            ).count()

            total_products = Product.objects.filter(created_at__lt=cutoff).count()
            total_orders = Order.objects.filter(created_at__lt=cutoff).count()

            revenue_dict = get_verified_collected_orders_queryset(
                Order.objects.filter(created_at__lt=cutoff)
            ).aggregate(total=Sum(get_net_order_revenue_expression()))
            total_revenue = float(revenue_dict['total'] or 0)

            try:
                _, created = AnalyticsSnapshot.objects.get_or_create(
                    date=target_date,
                    defaults={
                        'total_farmers': total_farmers,
                        'total_buyers': total_buyers,
                        'active_users': active_users,
                        'total_products': total_products,
                        'total_orders': total_orders,
                        'total_revenue': total_revenue,
                    },
                )
            except IntegrityError:
                created = False

    BusinessInsightService.generate_for_date(target_date)

    if not created:
        return f"Snapshot for {target_date} already exists."

    return f"Created snapshot for {target_date} with revenue {total_revenue}"
