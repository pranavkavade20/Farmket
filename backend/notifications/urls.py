from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import (
    NotificationViewSet,
    PushDeviceTokenDeactivateView,
    PushDeviceTokenRegisterView,
)

app_name = 'notifications'

router = SimpleRouter()
router.register(r'', NotificationViewSet, basename='notification')

urlpatterns = [
    path('push-tokens/deactivate/', PushDeviceTokenDeactivateView.as_view(), name='push-token-deactivate'),
    path('push-tokens/', PushDeviceTokenRegisterView.as_view(), name='push-token-register'),
    path('', include(router.urls)),
]
