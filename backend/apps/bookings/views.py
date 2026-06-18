from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from apps.bookings.models import Customer, Booking, Payment
from apps.bookings.serializers import (
    CustomerSerializer,
    BookingSerializer,
    PaymentSerializer,
    BookingPaymentCreateSerializer,
)
from apps.bookings.services.booking_service import BookingService


class CustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['name', 'phone']
    ordering = ['name']


class BookingViewSet(viewsets.ModelViewSet):
    queryset = Booking.objects.select_related('chalet', 'customer')
    serializer_class = BookingSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['chalet', 'customer', 'payment_status', 'status']
    search_fields = [
        'customer__name', 'customer__phone',
        'customer_name', 'customer_phone',
        'chalet__name',
    ]
    ordering_fields = ['check_in', 'check_out', 'final_amount', 'created_at']
    ordering = ['-check_in']

    def get_queryset(self):
        qs = super().get_queryset()
        unpaid_only = self.request.query_params.get('unpaid_only', '').lower()
        if unpaid_only in ('true', '1'):
            qs = qs.filter(remaining_amount__gt=0).exclude(status=Booking.Status.CANCELLED)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            booking = BookingService.create_booking(serializer.validated_data)
        except ValueError as e:
            from rest_framework.exceptions import ValidationError
            raise ValidationError(str(e))
        return Response(
            BookingSerializer(booking).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        try:
            booking = BookingService.update_booking(instance, serializer.validated_data)
        except ValueError as e:
            from rest_framework.exceptions import ValidationError
            raise ValidationError(str(e))
        return Response(BookingSerializer(booking).data)

    @action(detail=True, methods=['post'])
    def pay(self, request, pk=None):
        booking = self.get_object()
        serializer = BookingPaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        amount = serializer.validated_data['amount']
        booking.deposit += amount
        booking.save()
        return Response(BookingSerializer(booking).data)


class PaymentViewSet(viewsets.ModelViewSet):
    queryset = Payment.objects.select_related('booking', 'owner_contract')
    serializer_class = PaymentSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['booking', 'owner_contract']
    ordering = ['-payment_date']


class CalendarView(APIView):
    def get(self, request):
        start_date = request.query_params.get('start')
        end_date = request.query_params.get('end')
        chalet_id = request.query_params.get('chalet_id')
        bookings_only = request.query_params.get('bookings_only', '').lower() in ('true', '1')
        events = BookingService.get_calendar_events(
            start_date,
            end_date,
            chalet_id=chalet_id,
            bookings_only=bookings_only,
        )
        return Response(events)


class AvailabilityOverviewView(APIView):
    def get(self, request):
        search = request.query_params.get('search')
        start_date = request.query_params.get('start')
        end_date = request.query_params.get('end')
        data = BookingService.get_availability_overview(search, start_date, end_date)
        return Response(data)
