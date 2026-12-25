"""HTTP-only views for fees, invoices and Paystack payments."""
import json

from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsParent, roles_required

from . import paystack, selectors, services
from .models import Payment
from .serializers import (
    FeeItemCreateSerializer,
    FeeItemSerializer,
    InvoiceDetailSerializer,
    InvoiceGenerateSerializer,
    InvoiceSerializer,
    PaymentInitiateSerializer,
    PaymentSerializer,
)

AdminParentStudent = roles_required("admin", "parent", "student")


def _int_or_none(value):
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


class FeeItemListCreateView(APIView):
    """GET/POST /fees/items/ - Admin only."""

    permission_classes = [IsAdmin]

    def get(self, request):
        params = request.query_params
        queryset = selectors.get_fee_items_queryset(
            request.user,
            class_id=_int_or_none(params.get("class_id")),
            term=params.get("term") or None,
            session=params.get("session") or None,
            search=params.get("search"),
        )
        return paginate(
            request,
            queryset,
            FeeItemSerializer,
            context={"request": request},
            message="Fee items retrieved.",
        )

    def post(self, request):
        serializer = FeeItemCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fee_item = services.create_fee_item(serializer.validated_data)
        return created(FeeItemSerializer(fee_item).data, "Fee item created successfully.")


class InvoiceListCreateView(APIView):
    """GET invoices (Admin all / Parent own children / Student own) + POST generate batch (Admin)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [AdminParentStudent()]

    def get(self, request):
        params = request.query_params
        queryset = selectors.get_invoices_queryset(
            request.user,
            class_id=_int_or_none(params.get("class_id")),
            student_id=_int_or_none(params.get("student_id")),
            status=params.get("status") or None,
            term=params.get("term") or None,
            session=params.get("session") or None,
            search=params.get("search"),
        )
        return paginate(
            request,
            queryset,
            InvoiceSerializer,
            context={"request": request},
            message="Invoices retrieved.",
        )

    def post(self, request):
        """Generate term invoices for a class (batch)."""
        serializer = InvoiceGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = services.generate_term_invoices(request.user, serializer.validated_data)
        data = {
            "created_count": result["created_count"],
            "skipped_count": result["skipped_count"],
            "class_id": result["class_id"],
            "class_name": result["class_name"],
            "term": result["term"],
            "session": result["session"],
            "due_date": result["due_date"],
            "invoices": InvoiceSerializer(result["invoices"], many=True).data,
        }
        return created(
            data,
            f"Generated {result['created_count']} invoice(s) for {result['class_name']}.",
        )


class InvoiceDetailView(APIView):
    permission_classes = [AdminParentStudent]

    def get(self, request, pk: int):
        invoice = selectors.get_invoice_for_user(request.user, pk)
        if invoice is None:
            if selectors.get_invoice_by_id(pk) is not None:
                raise PermissionDenied("You do not have access to this invoice.")
            raise NotFound("Invoice not found.")
        return ok(
            InvoiceDetailSerializer(invoice, context={"request": request}).data,
            message="Invoice retrieved.",
        )


class InvoiceRemindView(APIView):
    """POST /fees/invoices/<pk>/remind/ - Admin sends a payment reminder."""

    permission_classes = [IsAdmin]

    def post(self, request, pk: int):
        invoice = selectors.get_invoice_by_id(pk)
        if invoice is None:
            raise NotFound("Invoice not found.")
        result = services.send_payment_reminder(request.user, invoice)
        return ok(result, message="Payment reminder sent.")


class PaymentListView(APIView):
    permission_classes = [AdminParentStudent]

    def get(self, request):
        params = request.query_params
        queryset = selectors.get_payments_queryset(
            request.user,
            status=params.get("status") or None,
            invoice_id=_int_or_none(params.get("invoice_id")),
            student_id=_int_or_none(params.get("student_id")),
            reference=params.get("reference") or None,
        )
        return paginate(
            request,
            queryset,
            PaymentSerializer,
            context={"request": request},
            message="Payments retrieved.",
        )


class PaymentInitiateView(APIView):
    """POST /payments/initiate/ (alias /payments/initialize/) - Parent only."""

    permission_classes = [IsParent]

    def post(self, request):
        serializer = PaymentInitiateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = services.initialize_payment(request.user, serializer.validated_data)
        payment = result["payment"]
        return created(
            {
                "payment_id": payment.id,
                "reference": result["reference"],
                "authorization_url": result["authorization_url"],
                "access_code": result["access_code"],
                "amount": result["amount"],
                "invoice_id": result["invoice"].id,
                "status": payment.status,
            },
            "Payment initialized. Complete checkout via the authorization URL.",
        )


class PaymentWebhookView(APIView):
    """POST /payments/webhook/ - Paystack calls this. Signature verified first."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        raw_body = request.body or b""
        signature = request.headers.get("X-Paystack-Signature") or request.META.get(
            "HTTP_X_PAYSTACK_SIGNATURE"
        )
        if not paystack.verify_signature(raw_body, signature):
            raise paystack.WebhookSignatureError()
        try:
            payload = json.loads(raw_body.decode("utf-8") or "{}")
        except (ValueError, UnicodeDecodeError) as exc:
            raise ValidationError({"payload": ["Invalid JSON payload."]}) from exc
        result = services.process_paystack_webhook(payload)
        # Webhook always acknowledges with 200 once processed/ignored.
        return ok(result, message="Webhook processed.")


class PaymentReceiptView(APIView):
    permission_classes = [AdminParentStudent]

    def get(self, request, pk: int):
        payment = selectors.get_payment_for_user(request.user, pk)
        if payment is None:
            if Payment.objects.filter(pk=pk).exists():
                raise PermissionDenied("You do not have access to this payment.")
            raise NotFound("Payment not found.")
        if payment.status != Payment.STATUS_PAID:
            raise ValidationError({"payment": ["Receipt is only available for paid payments."]})
        services.ensure_receipt(payment)
        payment = selectors.get_payment_by_id(pk)
        return ok(
            PaymentSerializer(payment, context={"request": request}).data,
            message="Receipt retrieved.",
        )
