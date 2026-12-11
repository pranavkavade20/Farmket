"""
URL configuration for farmket project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
import re
from urllib.parse import urlsplit
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
from farmket.health import liveness_view, readiness_view


def _forbid_private_chat_media(request, *args, **kwargs):
    return JsonResponse(
        {'error': 'Direct public access to private chat media is forbidden.'},
        status=403,
    )


def _private_chat_media_regex() -> str:
    media_path = urlsplit(getattr(settings, 'MEDIA_URL', '/media/') or '/media/').path.strip('/')
    if media_path:
        return rf'(?i)^{re.escape(media_path)}/chat/.*$'
    return r'(?i)^chat/.*$'

urlpatterns = [
    path('admin/', admin.site.urls),

    # Health & Readiness Probes (P6-INF-01)
    path('api/health/', readiness_view, name='health-readiness'),
    path('api/health/live/', liveness_view, name='health-liveness'),
    path('api/health/ready/', readiness_view, name='health-ready'),

    # API Routes
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    
    # JWT Authentication
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # API endpoints for apps
    path('api/accounts/', include('accounts.urls')),
    path('api/products/', include('products.urls')),
    path('api/crops/', include('crops.urls')),
    path('api/orders/', include('orders.urls')),
    path('api/chat/', include('chat.urls')),
    path('api/analytics/', include('analytics.urls')),
    path('api/notifications/', include('notifications.urls')),
    path('api/posts/', include('posts.urls')),
    re_path(_private_chat_media_regex(), _forbid_private_chat_media),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

admin.site.site_header = "Farmket Administration"
admin.site.site_title = "Farmket Admin Portal"
admin.site.index_title = "Welcome to Farmket Admin Portal"
