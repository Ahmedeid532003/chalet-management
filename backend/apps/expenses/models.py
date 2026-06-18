from django.db import models


class Expense(models.Model):
    class ExpenseType(models.TextChoices):
        MAINTENANCE = 'maintenance', 'صيانة'
        ELECTRICITY = 'electricity', 'كهرباء'
        WATER = 'water', 'مياه'
        CLEANING = 'cleaning', 'تنظيف'
        INTERNET = 'internet', 'إنترنت'
        SALARIES = 'salaries', 'مرتبات'
        PLUMBING = 'plumbing', 'سباكة'
        ELECTRICAL_REPAIR = 'electrical_repair', 'تصليح كهرباء'
        AC_REPAIR = 'ac_repair', 'تصليح تكييف'
        SECURITY_EXPENSE = 'security_expense', 'مصاريف أمن'
        INQUIRY_EXPENSE = 'inquiry_expense', 'مصاريف استعلام'
        PLUMBING_EXPENSE = 'plumbing_expense', 'مصاريف سباكة'
        CARPENTRY_REPAIR = 'carpentry_repair', 'تصليح نجارة'
        CLEANING_EXPENSE = 'cleaning_expense', 'مصاريف نضافة'
        PRODUCTS_PURCHASE = 'products_purchase', 'شراء منتجات'
        OTHER = 'other', 'أخرى'

    chalet = models.ForeignKey(
        'chalets.Chalet', on_delete=models.CASCADE, related_name='expenses'
    )
    expense_type = models.CharField(
        max_length=20, choices=ExpenseType.choices, db_index=True
    )
    custom_expense_type = models.CharField(max_length=100, blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(db_index=True)
    invoice_image = models.ImageField(
        upload_to='invoices/expenses/%Y/%m/', blank=True, null=True, verbose_name='صورة الفاتورة'
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'expenses'
        ordering = ['-date']
        indexes = [
            models.Index(fields=['chalet', 'date']),
            models.Index(fields=['expense_type', 'date']),
        ]
        verbose_name = 'مصروف'
        verbose_name_plural = 'المصروفات'

    def __str__(self):
        return f'{self.display_type} - {self.chalet.name}'

    @property
    def display_type(self):
        if self.expense_type == self.ExpenseType.OTHER and self.custom_expense_type:
            return self.custom_expense_type
        return self.get_expense_type_display()
