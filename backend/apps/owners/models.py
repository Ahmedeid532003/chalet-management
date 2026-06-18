from decimal import Decimal
from django.db import models
from django.core.exceptions import ValidationError
from django.utils import timezone


class Owner(models.Model):
    name = models.CharField(max_length=200, verbose_name='اسم المالك')
    phone = models.CharField(max_length=20, db_index=True, verbose_name='رقم التليفون')
    email = models.EmailField(blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'owners'
        ordering = ['name']
        verbose_name = 'مالك'
        verbose_name_plural = 'الملاك'

    def __str__(self):
        return self.name


class OwnerRentalContract(models.Model):
    class PaymentStatus(models.TextChoices):
        PAID = 'paid', 'مدفوع'
        UNPAID = 'unpaid', 'غير مدفوع'
        PARTIAL = 'partial', 'دفعة جزئية'

    class PaymentMethod(models.TextChoices):
        CASH = 'cash', 'نقدي'
        TRANSFER = 'transfer', 'تحويل بنكي'
        CHECK = 'check', 'شيك'

    chalet = models.ForeignKey(
        'chalets.Chalet', on_delete=models.CASCADE, related_name='owner_contracts'
    )
    owner = models.ForeignKey(Owner, on_delete=models.PROTECT, related_name='contracts')
    daily_rate = models.DecimalField(max_digits=12, decimal_places=2, verbose_name='إجمالي المطلوب')
    start_date = models.DateField(db_index=True, verbose_name='تاريخ البداية')
    end_date = models.DateField(db_index=True, verbose_name='تاريخ النهاية')
    days_count = models.PositiveIntegerField(default=0, verbose_name='عدد الأيام')
    total_cost = models.DecimalField(
        max_digits=14, decimal_places=2, default=0, verbose_name='إجمالي التكلفة'
    )
    payment_method = models.CharField(
        max_length=20, choices=PaymentMethod.choices, default=PaymentMethod.CASH
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.UNPAID,
        db_index=True,
    )
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    installments_count = models.PositiveSmallIntegerField(default=1, verbose_name='عدد أجزاء دفع الإيجار')
    installment_due_dates = models.JSONField(default=list, blank=True, verbose_name='مواعيد سداد الأجزاء')
    installment_amounts = models.JSONField(default=list, blank=True, verbose_name='مبالغ أجزاء الإيجار')
    security_deposit_amount = models.DecimalField(
        max_digits=14, decimal_places=2, default=0, verbose_name='قيمة التأمين'
    )
    security_deposit_paid = models.DecimalField(
        max_digits=14, decimal_places=2, default=0, verbose_name='التأمين المدفوع'
    )
    security_deposit_note = models.TextField(
        blank=True,
        default='يسترد التأمين عند استلام الوحدة',
        verbose_name='ملاحظة التأمين',
    )
    security_deposit_refunded_amount = models.DecimalField(
        max_digits=14, decimal_places=2, default=0, verbose_name='قيمة التأمين المستردة'
    )
    security_deposit_refund_notes = models.TextField(blank=True, verbose_name='ملاحظات استرداد التأمين')
    security_deposit_refunded_at = models.DateTimeField(blank=True, null=True)
    invoice_image = models.ImageField(
        upload_to='invoices/owner-contracts/%Y/%m/', blank=True, null=True, verbose_name='صورة الفاتورة'
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'owner_rental_contracts'
        ordering = ['-start_date']
        indexes = [
            models.Index(fields=['start_date', 'end_date']),
            models.Index(fields=['payment_status']),
        ]
        verbose_name = 'عقد إيجار من المالك'
        verbose_name_plural = 'عقود الإيجار من الملاك'

    def __str__(self):
        return f'{self.owner.name} - {self.chalet.name}'

    def calculate_days_and_cost(self):
        if self.start_date and self.end_date:
            delta = (self.end_date - self.start_date).days
            self.days_count = max(delta, 1)
        self.total_cost = Decimal(str(self.daily_rate or 0))

    def update_payment_status(self):
        if self.paid_amount > self.total_cost:
            self.paid_amount = self.total_cost
        if self.paid_amount >= self.total_cost and self.total_cost > 0:
            self.payment_status = self.PaymentStatus.PAID
        elif self.paid_amount > 0:
            self.payment_status = self.PaymentStatus.PARTIAL
        else:
            self.payment_status = self.PaymentStatus.UNPAID

    def save(self, *args, **kwargs):
        self.calculate_days_and_cost()
        self.update_payment_status()
        super().save(*args, **kwargs)

    def clean(self):
        if self.end_date and self.start_date and self.end_date < self.start_date:
            raise ValidationError('تاريخ النهاية يجب أن يكون بعد تاريخ البداية')
        if self.installments_count not in [1, 2, 3]:
            raise ValidationError('عدد أجزاء الدفع يجب أن يكون 1 أو 2 أو 3')
        if len(self.installment_due_dates or []) > self.installments_count:
            raise ValidationError('عدد مواعيد السداد أكبر من عدد الأجزاء')
        if len(self.installment_amounts or []) > self.installments_count:
            raise ValidationError('عدد مبالغ السداد أكبر من عدد الأجزاء')

    def refund_security_deposit(self, amount, notes=''):
        self.security_deposit_refunded_amount = amount
        self.security_deposit_refund_notes = notes
        self.security_deposit_refunded_at = timezone.now()
        self.save(
            update_fields=[
                'security_deposit_refunded_amount',
                'security_deposit_refund_notes',
                'security_deposit_refunded_at',
                'updated_at',
            ]
        )


class OwnerContractPayment(models.Model):
    contract = models.ForeignKey(
        OwnerRentalContract, on_delete=models.CASCADE, related_name='installment_payments'
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2, verbose_name='قيمة الدفعة')
    notes = models.TextField(blank=True)
    paid_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'owner_contract_payments'
        ordering = ['-paid_at']
        verbose_name = 'دفعة إيجار للمالك'
        verbose_name_plural = 'دفعات إيجار الملاك'

    def __str__(self):
        return f'{self.contract} - {self.amount}'
