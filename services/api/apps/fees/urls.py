"""URL patterns for fees, invoices and payments.

Supports both /fees/... and contract aliases (/fee-items/, /invoices/, /payments/).
"""
from config.routing import api_route

from .views import (
    FeeItemListCreateView,
    InvoiceDetailView,
    InvoiceListCreateView,
    InvoiceRemindView,
    PaymentInitiateView,
    PaymentListView,
    PaymentReceiptView,
    PaymentWebhookView,
)

urlpatterns = [
    # Fee items
    *api_route("fees/items/", FeeItemListCreateView.as_view(), name="fees-items"),
    *api_route("fee-items/", FeeItemListCreateView.as_view(), name="fee-items-alias"),
    # Invoices
    *api_route(
        "fees/invoices/generate-term-invoices/",
        InvoiceListCreateView.as_view(),
        name="fees-invoices-generate",
    ),
    *api_route("fees/invoices/", InvoiceListCreateView.as_view(), name="fees-invoices"),
    *api_route("invoices/", InvoiceListCreateView.as_view(), name="invoices-alias"),
    *api_route("fees/invoices/<int:pk>/", InvoiceDetailView.as_view(), name="fees-invoice-detail"),
    *api_route("invoices/<int:pk>/", InvoiceDetailView.as_view(), name="invoices-detail-alias"),
    *api_route("fees/invoices/<int:pk>/remind/", InvoiceRemindView.as_view(), name="fees-invoice-remind"),
    *api_route("invoices/<int:pk>/remind/", InvoiceRemindView.as_view(), name="invoices-remind-alias"),
    # Payments
    *api_route("fees/payments/initiate/", PaymentInitiateView.as_view(), name="fees-payments-initiate"),
    *api_route("fees/payments/webhook/", PaymentWebhookView.as_view(), name="fees-payments-webhook"),
    *api_route(
        "fees/payments/<int:pk>/receipt/",
        PaymentReceiptView.as_view(),
        name="fees-payment-receipt",
    ),
    *api_route("fees/payments/", PaymentListView.as_view(), name="fees-payments"),
    *api_route("payments/initiate/", PaymentInitiateView.as_view(), name="payments-initiate"),
    *api_route("payments/initialize/", PaymentInitiateView.as_view(), name="payments-initialize"),
    *api_route("payments/webhook/", PaymentWebhookView.as_view(), name="payments-webhook"),
    *api_route("payments/<int:pk>/receipt/", PaymentReceiptView.as_view(), name="payments-receipt"),
    *api_route("payments/", PaymentListView.as_view(), name="payments-list"),
]
