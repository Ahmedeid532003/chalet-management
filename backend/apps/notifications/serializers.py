from rest_framework import serializers
from apps.notifications.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    notification_type_display = serializers.CharField(
        source='get_notification_type_display', read_only=True
    )
    booking_check_in = serializers.DateField(source='related_booking.check_in', read_only=True)
    booking_check_out = serializers.DateField(source='related_booking.check_out', read_only=True)
    booking_customer_name = serializers.CharField(source='related_booking.customer_name', read_only=True)
    booking_customer_phone = serializers.CharField(source='related_booking.customer_phone', read_only=True)
    chalet_name = serializers.CharField(source='related_chalet.name', read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id', 'title', 'message', 'notification_type',
            'notification_type_display', 'priority', 'is_read',
            'related_chalet', 'related_booking', 'related_contract',
            'booking_check_in', 'booking_check_out', 'booking_customer_name',
            'booking_customer_phone', 'chalet_name',
            'created_at',
        ]
        read_only_fields = ['created_at']
