from django.db import models


class CapitalVaultEntry(models.Model):
    amount = models.DecimalField(max_digits=14, decimal_places=2, verbose_name='المبلغ')
    note = models.TextField(blank=True, verbose_name='الملاحظة')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'capital_vault_entries'
        ordering = ['-created_at']
        verbose_name = 'سجل خزنة رأس المال'
        verbose_name_plural = 'سجلات خزنة رأس المال'

    def __str__(self):
        return f'{self.amount} - {self.created_at:%Y-%m-%d}'


class OutgoingEntry(models.Model):
    amount = models.DecimalField(max_digits=14, decimal_places=2, verbose_name='المبلغ')
    note = models.TextField(blank=True, verbose_name='الملاحظة')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'outgoing_entries'
        ordering = ['-created_at']
        verbose_name = 'خرج'
        verbose_name_plural = 'الخوارج'

    def __str__(self):
        return f'{self.amount} - {self.created_at:%Y-%m-%d}'
