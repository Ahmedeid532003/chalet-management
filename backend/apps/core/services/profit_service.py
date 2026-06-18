from decimal import Decimal

from django.db.models import Sum

from apps.chalets.models import Chalet
from apps.bookings.models import Booking
from apps.expenses.models import Expense
from apps.owners.models import OwnerRentalContract


class ProfitService:
    @staticmethod
    def calculate_chalet_profit(chalet_id, start_date=None, end_date=None):
        chalet = Chalet.objects.get(pk=chalet_id)
        bookings = Booking.objects.filter(
            chalet=chalet
        ).exclude(
            status=Booking.Status.CANCELLED
        ).select_related('customer').order_by('-check_in')
        if start_date:
            bookings = bookings.filter(check_in__gte=start_date)
        if end_date:
            bookings = bookings.filter(check_out__lte=end_date)
        revenue = bookings.aggregate(total=Sum('deposit'))['total'] or Decimal('0')

        owner_contracts = OwnerRentalContract.objects.filter(
            chalet=chalet
        ).select_related('owner').order_by('-start_date')
        if start_date:
            owner_contracts = owner_contracts.filter(end_date__gte=start_date)
        if end_date:
            owner_contracts = owner_contracts.filter(start_date__lte=end_date)
        owner_cost = owner_contracts.aggregate(total=Sum('total_cost'))['total'] or Decimal('0')

        expenses_qs = Expense.objects.filter(
            chalet=chalet
        ).order_by('-date')
        if start_date:
            expenses_qs = expenses_qs.filter(date__gte=start_date)
        if end_date:
            expenses_qs = expenses_qs.filter(date__lte=end_date)
        expenses = expenses_qs.aggregate(total=Sum('amount'))['total'] or Decimal('0')

        net_profit = revenue - owner_cost - expenses
        return {
            'chalet_id': chalet_id,
            'chalet_name': chalet.name,
            'total_revenue': float(revenue),
            'owner_cost': float(owner_cost),
            'total_expenses': float(expenses),
            'net_profit': float(net_profit),
            'bookings': [
                {
                    'id': booking.id,
                    'customer_name': booking.customer_name or 'عميل',
                    'check_in': booking.check_in,
                    'check_out': booking.check_out,
                    'days_count': booking.days_count,
                    'final_amount': float(booking.final_amount),
                    'profit': float(booking.profit),
                    'payment_status': booking.payment_status,
                }
                for booking in bookings[:100]
            ],
            'owner_contracts': [
                {
                    'id': contract.id,
                    'owner_name': contract.owner.name,
                    'start_date': contract.start_date,
                    'end_date': contract.end_date,
                    'days_count': contract.days_count,
                    'daily_rate': float(contract.daily_rate),
                    'total_cost': float(contract.total_cost),
                    'payment_status': contract.payment_status,
                }
                for contract in owner_contracts[:100]
            ],
            'expenses': [
                {
                    'id': expense.id,
                    'expense_type': expense.display_type,
                    'amount': float(expense.amount),
                    'date': expense.date,
                    'notes': expense.notes,
                }
                for expense in expenses_qs[:100]
            ],
        }

    @staticmethod
    def calculate_system_profit(start_date=None, end_date=None, chalet_id=None):
        chalets = Chalet.objects.filter(is_active=True)
        if chalet_id:
            chalets = chalets.filter(pk=chalet_id)
        results = []
        total_revenue = Decimal('0')
        total_expenses = Decimal('0')
        total_owner_cost = Decimal('0')

        for chalet in chalets:
            data = ProfitService.calculate_chalet_profit(chalet.id, start_date, end_date)
            results.append(data)
            total_revenue += Decimal(str(data['total_revenue']))
            total_expenses += Decimal(str(data['total_expenses']))
            total_owner_cost += Decimal(str(data['owner_cost']))

        best_chalet = max(results, key=lambda x: x['net_profit'], default=None)
        total_chalets = chalets.count()
        rented = chalets.filter(status=Chalet.Status.RENTED).count()
        occupancy_rate = (rented / total_chalets * 100) if total_chalets > 0 else 0

        return {
            'chalets': results,
            'total_revenue': float(total_revenue),
            'total_expenses': float(total_expenses),
            'total_owner_costs': float(total_owner_cost),
            'net_profit': float(total_revenue - total_expenses - total_owner_cost),
            'best_chalet': best_chalet,
            'occupancy_rate': round(occupancy_rate, 2),
        }
