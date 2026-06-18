from django.db.models import Q

from apps.bookings.models import Booking
from apps.chalets.models import Chalet
from apps.notifications.services.notification_service import NotificationService


class BookingService:
    @staticmethod
    def check_overlap(chalet_id, check_in, check_out, exclude_id=None):
        qs = Booking.objects.filter(
            chalet_id=chalet_id,
            status__in=[
                Booking.Status.PENDING,
                Booking.Status.CONFIRMED,
                Booking.Status.CHECKED_IN,
            ],
        ).filter(
            Q(check_in__lt=check_out) & Q(check_out__gt=check_in)
        )
        if exclude_id:
            qs = qs.exclude(pk=exclude_id)
        return qs.exists()

    @staticmethod
    def create_booking(data):
        if BookingService.check_overlap(
            data['chalet'].id, data['check_in'], data['check_out']
        ):
            raise ValueError('يوجد حجز متداخل في هذه الفترة')

        booking = Booking.objects.create(**data)
        chalet = data['chalet']
        chalet.status = Chalet.Status.RENTED
        chalet.save(update_fields=['status'])
        NotificationService.check_upcoming_booking(booking)
        return booking

    @staticmethod
    def update_booking(instance, data):
        check_in = data.get('check_in', instance.check_in)
        check_out = data.get('check_out', instance.check_out)
        chalet = data.get('chalet', instance.chalet)

        if BookingService.check_overlap(chalet.id, check_in, check_out, instance.pk):
            raise ValueError('يوجد حجز متداخل في هذه الفترة')

        for key, value in data.items():
            setattr(instance, key, value)
        instance.save()
        NotificationService.check_upcoming_booking(instance)
        return instance

    @staticmethod
    def get_calendar_events(start_date=None, end_date=None, chalet_id=None, bookings_only=False):
        from apps.owners.models import OwnerRentalContract

        bookings_qs = Booking.objects.select_related('chalet', 'customer').exclude(
            status=Booking.Status.CANCELLED
        )
        contracts_qs = OwnerRentalContract.objects.select_related('chalet', 'owner')

        if chalet_id:
            bookings_qs = bookings_qs.filter(chalet_id=chalet_id)
            contracts_qs = contracts_qs.filter(chalet_id=chalet_id)

        if start_date:
            bookings_qs = bookings_qs.filter(check_out__gte=start_date)
            contracts_qs = contracts_qs.filter(end_date__gte=start_date)
        if end_date:
            bookings_qs = bookings_qs.filter(check_in__lte=end_date)
            contracts_qs = contracts_qs.filter(start_date__lte=end_date)

        events = []
        for b in bookings_qs:
            customer_name = b.customer_name or 'عميل'
            events.append({
                'id': f'booking-{b.id}',
                'type': 'booking',
                'title': f'{customer_name} - {b.chalet.name}',
                'start': str(b.check_in),
                'end': str(b.check_out),
                'chalet_id': b.chalet_id,
                'chalet_name': b.chalet.name,
                'status': b.status,
                'color': '#ef4444',
            })
        if not bookings_only:
            for c in contracts_qs:
                events.append({
                    'id': f'contract-{c.id}',
                    'type': 'owner_contract',
                    'title': f'عقد مالك: {c.owner.name} - {c.chalet.name}',
                    'start': str(c.start_date),
                    'end': str(c.end_date),
                    'chalet_id': c.chalet_id,
                    'chalet_name': c.chalet.name,
                    'status': c.payment_status,
                    'color': '#f59e0b',
                })
        return events

    @staticmethod
    def get_availability_overview(search=None, start_date=None, end_date=None):
        from datetime import date

        from apps.chalets.models import Chalet

        today = start_date or date.today()
        if isinstance(today, str):
            today = date.fromisoformat(today)

        active_statuses = [
            Booking.Status.PENDING,
            Booking.Status.CONFIRMED,
            Booking.Status.CHECKED_IN,
        ]

        chalets = Chalet.objects.filter(is_active=True).order_by('name')
        search_value = (search or '').strip().lower()

        def chalet_matches(chalet):
            if not search_value:
                return True
            return (
                search_value in chalet.name.lower()
                or search_value in (chalet.code or '').lower()
            )

        def booking_matches(booking):
            if not search_value:
                return True
            if chalet_matches(booking.chalet):
                return True
            customer_name = (booking.customer_name or '').lower()
            customer_phone = (booking.customer_phone or '').replace(' ', '')
            return (
                search_value in customer_name
                or search_value in customer_phone
                or search_value.replace(' ', '') in customer_phone
            )

        booked = []
        available = []

        for chalet in chalets:
            bookings = Booking.objects.filter(
                chalet=chalet,
                status__in=active_statuses,
                check_out__gt=today,
            ).select_related('chalet').order_by('check_in')

            chalet_bookings = [b for b in bookings if booking_matches(b)]

            for booking in chalet_bookings:
                booked.append({
                    'booking_id': booking.id,
                    'chalet_id': chalet.id,
                    'chalet_name': chalet.name,
                    'customer_name': booking.customer_name or 'عميل',
                    'customer_phone': booking.customer_phone or '',
                    'start': str(max(booking.check_in, today)),
                    'end': str(booking.check_out),
                })

            if search_value and not chalet_matches(chalet):
                continue

            future_bookings = list(bookings)
            cursor = today
            for booking in future_bookings:
                if booking.check_in > cursor:
                    available.append({
                        'chalet_id': chalet.id,
                        'chalet_name': chalet.name,
                        'start': str(cursor),
                        'end': str(booking.check_in),
                        'is_open_ended': False,
                    })
                cursor = max(cursor, booking.check_out)

            if cursor >= today and (not future_bookings or cursor > today):
                available.append({
                    'chalet_id': chalet.id,
                    'chalet_name': chalet.name,
                    'start': str(cursor if future_bookings else today),
                    'end': None,
                    'is_open_ended': True,
                })

        booked.sort(key=lambda item: (item['start'], item['chalet_name']))
        available.sort(key=lambda item: (item['start'], item['chalet_name']))
        return {'booked': booked, 'available': available}
