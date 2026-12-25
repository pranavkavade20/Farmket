from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CartViewSet, CartItemViewSet, OrderViewSet, OrderItemViewSet,
    VerifyPaymentView, FailPaymentView, SandboxCompletePaymentView,
    PaymentWebhookView, HostedCheckoutView, RetryRefundView,
)
from .payout_views import (
    FarmerPayoutSummaryView,
    FarmerSettlementLedgerListView,
    FarmerPayoutBatchListView,
    FarmerPayoutBatchDetailView,
    AdminEligibleFarmersView,
    AdminCreatePayoutBatchView,
    AdminApprovePayoutBatchView,
    AdminMarkPayoutBatchPaidView,
    AdminFailPayoutBatchView,
    AdminCancelPayoutBatchView,
    AdminPayoutReconciliationView,
    AdminPayoutExportCsvView,
)
from .logistics_views import (
    DeliverySlotListView,
    AdminDeliverySlotListCreateView,
    AdminDeliverySlotDetailView,
    AdminGenerateDeliverySlotsView,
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
    # Farmer Payout & Settlement Ledger (P8-PAY-02 / FR-043)
    path('payouts/summary/', FarmerPayoutSummaryView.as_view(), name='payout-summary'),
    path('payouts/ledger/', FarmerSettlementLedgerListView.as_view(), name='payout-ledger'),
    path('payouts/batches/', FarmerPayoutBatchListView.as_view(), name='payout-batch-list'),
    path('payouts/batches/<int:pk>/', FarmerPayoutBatchDetailView.as_view(), name='payout-batch-detail'),
    path('admin/payouts/eligible-farmers/', AdminEligibleFarmersView.as_view(), name='admin-payout-eligible-farmers'),
    path('admin/payouts/batches/', AdminCreatePayoutBatchView.as_view(), name='admin-payout-batch-create'),
    path('admin/payouts/batches/<int:pk>/approve/', AdminApprovePayoutBatchView.as_view(), name='admin-payout-batch-approve'),
    path('admin/payouts/batches/<int:pk>/mark-paid/', AdminMarkPayoutBatchPaidView.as_view(), name='admin-payout-batch-mark-paid'),
    path('admin/payouts/batches/<int:pk>/fail/', AdminFailPayoutBatchView.as_view(), name='admin-payout-batch-fail'),
    path('admin/payouts/batches/<int:pk>/cancel/', AdminCancelPayoutBatchView.as_view(), name='admin-payout-batch-cancel'),
    path('admin/payouts/reconciliation/', AdminPayoutReconciliationView.as_view(), name='admin-payout-reconciliation'),
    path('admin/payouts/export/', AdminPayoutExportCsvView.as_view(), name='admin-payout-export'),
    # Delivery Slots & Scheduling (P8-LOG-01 / FR-044)
    path('delivery-slots/', DeliverySlotListView.as_view(), name='delivery-slot-list'),
    path('admin/delivery-slots/', AdminDeliverySlotListCreateView.as_view(), name='admin-delivery-slot-list-create'),
    path('admin/delivery-slots/generate/', AdminGenerateDeliverySlotsView.as_view(), name='admin-delivery-slot-generate'),
    path('admin/delivery-slots/<int:pk>/', AdminDeliverySlotDetailView.as_view(), name='admin-delivery-slot-detail'),
    path('', include(router.urls)),
]