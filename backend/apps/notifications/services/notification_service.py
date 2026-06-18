from datetime import date, datetime, timedelta
from decimal import Decimal

from apps.notifications.models import Notification


class NotificationService:
    @staticmethod
    def create_notification(title, message, notification_type, priority='medium', **relations):
        return Notification.objects.create(
            title=title,
            message=message,
            notification_type=notification_type,
            priority=priority,
            related_chalet=relations.get('chalet'),
            related_booking=relations.get('booking'),
            related_contract=relations.get('contract'),
        )

    @staticmethod
    def create_daily_notification(title, message, notification_type, priority='medium', **relations):
        today = date.today()
        exists = Notification.objects.filter(
            notification_type=notification_type,
            related_booking=relations.get('booking'),
            related_contract=relations.get('contract'),
            message=message,
            created_at__date=today,
        ).exists()
        if exists:
            return None
        return NotificationService.create_notification(
            title,
            message,
            notification_type,
            priority,
            **relations,
        )

    @staticmethod
    def check_owner_contract_expiry(contract):
        today = date.today()
        days_left = (contract.end_date - today).days
        if days_left <= 7:
            NotificationService.create_notification(
                title='اقتراب انتهاء عقد إيجار من المالك',
                message=f'عقد {contract.owner.name} للشاليه {contract.chalet.name} ينتهي خلال {days_left} يوم',
                notification_type=Notification.NotificationType.OWNER_CONTRACT_EXPIRY,
                priority='high' if days_left <= 3 else 'medium',
                chalet=contract.chalet,
                contract=contract,
            )

    @staticmethod
    def check_upcoming_booking(booking):
        today = date.today()
        customer_name = booking.customer_name or 'عميل'
        days_until = (booking.check_in - today).days
        if 0 <= days_until <= 3:
            starts_at = 'غداً' if days_until == 1 else 'اليوم' if days_until == 0 else f'خلال {days_until} يوم'
            NotificationService.create_notification(
                title='حجز قادم',
                message=f'حجز {customer_name} للشاليه {booking.chalet.name} يبدأ {starts_at}',
                notification_type=Notification.NotificationType.UPCOMING_BOOKING,
                priority='high' if days_until <= 1 else 'medium',
                chalet=booking.chalet,
                booking=booking,
            )
        days_until_checkout = (booking.check_out - today).days
        if 0 <= days_until_checkout <= 1:
            ends_at = 'غداً' if days_until_checkout == 1 else 'اليوم'
            NotificationService.create_notification(
                title='انتهاء إقامة عميل',
                message=f'إقامة {customer_name} في {booking.chalet.name} تنتهي {ends_at}',
                notification_type=Notification.NotificationType.CHECKOUT_REMINDER,
                priority='high',
                chalet=booking.chalet,
                booking=booking,
            )

    @staticmethod
    def check_remaining_payments():
        from apps.bookings.models import Booking
        from apps.owners.models import OwnerRentalContract

        today = date.today()
        for booking in Booking.objects.filter(
            payment_status__in=['unpaid', 'partial'],
            remaining_amount__gt=0,
        ).exclude(status='cancelled'):
            days_until_due = (booking.check_in - today).days
            if days_until_due <= 5:
                due_text = (
                    'اليوم'
                    if days_until_due == 0
                    else 'غداً'
                    if days_until_due == 1
                    else f'خلال {days_until_due} يوم'
                    if days_until_due > 1
                    else f'متأخرة {abs(days_until_due)} يوم'
                )
                NotificationService.create_daily_notification(
                    title='موعد دفعة عميل',
                    message=(
                        f'دفعة العميل {booking.customer_name or "عميل"} للشاليه {booking.chalet.name} '
                        f'قيمتها {booking.remaining_amount} مستحقة {due_text}'
                    ),
                    notification_type=Notification.NotificationType.CUSTOMER_PAYMENT_DUE,
                    priority='high' if days_until_due <= 1 else 'medium',
                    chalet=booking.chalet,
                    booking=booking,
                )

        for contract in OwnerRentalContract.objects.filter(
            payment_status__in=['unpaid', 'partial'],
        ).select_related('owner', 'chalet'):
            next_installment = NotificationService.get_next_owner_installment(contract)
            if next_installment:
                due_date, amount = next_installment
                days_until_due = (due_date - today).days
                if days_until_due <= 5:
                    due_text = (
                        'اليوم'
                        if days_until_due == 0
                        else 'غداً'
                        if days_until_due == 1
                        else f'خلال {days_until_due} يوم'
                        if days_until_due > 1
                        else f'متأخرة {abs(days_until_due)} يوم'
                    )
                    NotificationService.create_daily_notification(
                        title='موعد دفعة للمالك',
                        message=(
                            f'دفعة للمالك {contract.owner.name} عن الشاليه {contract.chalet.name} '
                            f'قيمتها {amount} مستحقة {due_text}'
                        ),
                        notification_type=Notification.NotificationType.OWNER_PAYMENT_DUE,
                        priority='high' if days_until_due <= 1 else 'medium',
                        chalet=contract.chalet,
                        contract=contract,
                    )

    @staticmethod
    def get_next_owner_installment(contract):
        paid = Decimal(str(contract.paid_amount or 0))
        running_total = Decimal('0')

        for index, due_date_value in enumerate(contract.installment_due_dates or []):
            if not due_date_value:
                continue
            amounts = contract.installment_amounts or []
            amount = Decimal(str(amounts[index] if index < len(amounts) and amounts[index] else 0))
            if amount <= 0:
                continue
            running_total += amount
            if paid < running_total:
                if isinstance(due_date_value, date):
                    due_date = due_date_value
                else:
                    due_date = datetime.strptime(str(due_date_value), '%Y-%m-%d').date()
                return due_date, amount

        remaining = Decimal(str(contract.total_cost or 0)) - paid
        if remaining > 0 and contract.end_date:
            return contract.end_date, remaining
        return None

    @staticmethod
    def generate_all_notifications():
        from apps.bookings.models import Booking
        from apps.owners.models import OwnerRentalContract

        for contract in OwnerRentalContract.objects.select_related('owner', 'chalet'):
            NotificationService.check_owner_contract_expiry(contract)

        for booking in Booking.objects.select_related('customer', 'chalet').exclude(
            status='cancelled'
        ):
            NotificationService.check_upcoming_booking(booking)

        NotificationService.check_remaining_payments()
