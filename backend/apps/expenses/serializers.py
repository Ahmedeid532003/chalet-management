from rest_framework import serializers
from apps.expenses.models import Expense


class ExpenseSerializer(serializers.ModelSerializer):
    chalet_name = serializers.CharField(source='chalet.name', read_only=True)
    expense_type_display = serializers.CharField(source='display_type', read_only=True)

    class Meta:
        model = Expense
        fields = [
            'id', 'chalet', 'chalet_name', 'expense_type', 'expense_type_display',
            'custom_expense_type', 'amount', 'date', 'invoice_image', 'notes', 'created_at', 'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']
