from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CapitalVaultEntryViewSet, OutgoingEntryViewSet, DashboardView, GlobalSearchView, ReportsView

router = DefaultRouter()
router.register('capital-vault', CapitalVaultEntryViewSet, basename='capital-vault')
router.register('outgoings', OutgoingEntryViewSet, basename='outgoings')

urlpatterns = [
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    path('search/', GlobalSearchView.as_view(), name='global-search'),
    path('reports/', ReportsView.as_view(), name='reports'),
] + router.urls
