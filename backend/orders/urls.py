from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CartViewSet, CartItemViewSet, OrderViewSet, OrderItemViewSet,
    VerifyPaymentView, FailPaymentView, SandboxCompletePaymentView,
    PaymentWebhookView, HostedCheckoutView, RetryRefundView,
)

app_name = 'orders'

router = DefaultRouter()
router.register(r'carts', CartViewSet, basename='cart')
router.register(r'cart-items', CartItemViewSet, basename='cart-item')
router.register(r'orders', OrderViewSet, basename='order')
router.register(r'order-items', OrderItemViewSet, basename='order-item')

urlpatterns = [
    path('payments/verify/', VerifyPaymentView.as_view(), name='payment-verify'),
    path('payments/fail/', FailPaymentView.as_view(), name='payment-fail'),
    path('payments/sandbox/complete/', SandboxCompletePaymentView.as_view(), name='payment-sandbox-complete'),
    path('payments/webhook/', PaymentWebhookView.as_view(), name='payment-webhook'),
    path('payments/hosted-checkout/<str:provider_order_id>/', HostedCheckoutView.as_view(), name='payment-hosted-checkout'),
    path('refunds/<int:pk>/retry/', RetryRefundView.as_view(), name='refund-retry'),
    path('', include(router.urls)),
]