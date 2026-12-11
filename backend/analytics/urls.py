from django.urls import path
from .views import (
    FarmerAnalyticsView, 
    BuyerAnalyticsView,
    PublicPlatformStatsView,
    AdminExecutiveOverviewAPIView,
    AdminUserAnalyticsAPIView,
    AdminMarketplaceAnalyticsAPIView,
    AdminCropAnalyticsAPIView,
    AdminExportReportAPIView,
    AdminBusinessInsightsAPIView,
    AdminGenerateInsightsAPIView,
)

app_name = 'analytics'

urlpatterns = [
    path('farmer/', FarmerAnalyticsView.as_view(), name='analytics-farmer'),
    path('buyer/', BuyerAnalyticsView.as_view(), name='analytics-buyer'),
    path('platform-stats/', PublicPlatformStatsView.as_view(), name='analytics-platform-stats'),
    path('public-stats/', PublicPlatformStatsView.as_view(), name='analytics-public-stats'),
    
    # Admin API Routes
    path('admin/executive/', AdminExecutiveOverviewAPIView.as_view(), name='admin-executive'),
    path('admin/users/', AdminUserAnalyticsAPIView.as_view(), name='admin-users'),
    path('admin/marketplace/', AdminMarketplaceAnalyticsAPIView.as_view(), name='admin-marketplace'),
    path('admin/crops/', AdminCropAnalyticsAPIView.as_view(), name='admin-crops'),
    path('admin/export/', AdminExportReportAPIView.as_view(), name='admin-export'),
    path('admin/insights/', AdminBusinessInsightsAPIView.as_view(), name='admin-insights'),
    path('admin/insights/generate/', AdminGenerateInsightsAPIView.as_view(), name='admin-insights-generate'),
]
