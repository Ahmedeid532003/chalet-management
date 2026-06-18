from decimal import Decimal
from rest_framework import serializers
from apps.owners.models import Owner, OwnerRentalContract, OwnerContractPayment

class OwnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Owner
        fields = ['id', 'name', 'phone', 'email', 'notes', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']


class OwnerContractPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = OwnerContractPayment
        fields = ['id', 'amount', 'notes', 'paid_at']
        read_only_fields = ['paid_at']


class OwnerRentalContractSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source='owner.name', read_only=True)
    chalet_name = serializers.CharField(source='chalet.name', read_only=True)
    payment_status_display = serializers.CharField(
        source='get_payment_status_display', read_only=True
    )
    payment_method_display = serializers.CharField(
        source='get_payment_method_display', read_only=True
    )
    remaining_amount = serializers.SerializerMethodField()
    installment_amount = serializers.SerializerMethodField()
    next_installment_due_date = serializers.SerializerMethodField()
    next_installment_amount = serializers.SerializerMethodField()
    security_deposit_remaining = serializers.SerializerMethodField()
    payments = OwnerContractPaymentSerializer(source='installment_payments', many=True, read_only=True)

    class Meta:
        model = OwnerRentalContract
        fields = [
            'id', 'chalet', 'chalet_name', 'owner', 'owner_name',
            'daily_rate', 'start_date', 'end_date', 'days_count', 'total_cost',
            'installments_count', 'installment_amount', 'installment_due_dates',
            'installment_amounts', 'next_installment_due_date', 'next_installment_amount',
            'payment_method', 'payment_method_display',
            'payment_status', 'payment_status_display',
            'paid_amount', 'remaining_amount',
            'security_deposit_amount', 'security_deposit_paid', 'security_deposit_remaining',
            'security_deposit_note', 'security_deposit_refunded_amount',
            'security_deposit_refund_notes', 'security_deposit_refunded_at',
            'payments', 'invoice_image', 'notes',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'days_count', 'total_cost', 'payment_status',
            'security_deposit_refunded_amount', 'security_deposit_refund_notes',
            'security_deposit_refunded_at', 'created_at', 'updated_at',
        ]

    def get_remaining_amount(self, obj):
        return float(obj.total_cost - obj.paid_amount)

    def get_installment_amount(self, obj):
        if not obj.installments_count:
            return float(obj.total_cost)
        return float(obj.total_cost / Decimal(obj.installments_count))

    def get_next_installment_due_date(self, obj):
        dates = obj.installment_due_dates or []
        if not dates or obj.paid_amount >= obj.total_cost:
            return None
        next_index = self._get_next_installment_index(obj)
        if next_index < len(dates):
            return dates[next_index]
        return None

    def get_next_installment_amount(self, obj):
        if obj.paid_amount >= obj.total_cost:
            return None
        amounts = obj.installment_amounts or []
        next_index = self._get_next_installment_index(obj)
        if next_index < len(amounts) and amounts[next_index] not in ['', None]:
            return amounts[next_index]
        return str(obj.total_cost - obj.paid_amount)

    def _get_next_installment_index(self, obj):
        paid_count = obj.installment_payments.count()
        if paid_count:
            return paid_count
        amounts = [Decimal(str(amount or 0)) for amount in (obj.installment_amounts or [])]
        paid_amount = obj.paid_amount
        index = 0
        for amount in amounts:
            if amount > 0 and paid_amount >= amount:
                paid_amount -= amount
                index += 1
            else:
                break
        return index

    def get_security_deposit_remaining(self, obj):
        return float(obj.security_deposit_amount - obj.security_deposit_paid)

    def validate(self, data):
        start = data.get('start_date', getattr(self.instance, 'start_date', None))
        end = data.get('end_date', getattr(self.instance, 'end_date', None))
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'تاريخ النهاية يجب أن يكون بعد البداية'})
        installments_count = data.get('installments_count', getattr(self.instance, 'installments_count', 1))
        if installments_count not in [1, 2, 3]:
            raise serializers.ValidationError({'installments_count': 'اختار 1 أو 2 أو 3 أجزاء فقط'})
        due_dates = data.get('installment_due_dates', getattr(self.instance, 'installment_due_dates', [])) or []
        if len(due_dates) > installments_count:
            raise serializers.ValidationError({'installment_due_dates': 'عدد مواعيد السداد أكبر من عدد الأجزاء'})
        amounts = data.get('installment_amounts', getattr(self.instance, 'installment_amounts', [])) or []
        if len(amounts) > installments_count:
            raise serializers.ValidationError({'installment_amounts': 'عدد مبالغ السداد أكبر من عدد الأجزاء'})
        return data


class OwnerContractPaymentCreateSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal('0.01'))
    notes = serializers.CharField(required=False, allow_blank=True)
