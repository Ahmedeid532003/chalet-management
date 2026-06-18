from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from django.db.models import Sum

from apps.chalets.models import Chalet
from apps.expenses.models import Expense
from apps.expenses.serializers import ExpenseSerializer


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.select_related('chalet')
    serializer_class = ExpenseSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['chalet', 'expense_type']
    search_fields = ['notes', 'chalet__name']
    ordering_fields = ['date', 'amount']
    ordering = ['-date']

    @action(detail=False, methods=['get'])
    def types(self, request):
        return Response([
            {'value': c[0], 'label': c[1]}
            for c in Expense.ExpenseType.choices
        ])

    @action(detail=False, methods=['get'])
    def summary(self, request):
        qs = self.filter_queryset(self.get_queryset())
        by_type = qs.values('expense_type').annotate(total=Sum('amount'))
        return Response({
            'total': float(qs.aggregate(t=Sum('amount'))['t'] or 0),
            'count': qs.count(),
            'by_type': [
                {'type': item['expense_type'], 'total': float(item['total'])}
                for item in by_type
            ],
        })

    @action(detail=False, methods=['post'])
    def create_for_city(self, request):
        city = request.data.get('city')
        if not city:
            return Response({'city': 'اختر المدينة'}, status=status.HTTP_400_BAD_REQUEST)

        chalets = Chalet.objects.filter(is_active=True, city=city)
        if not chalets.exists():
            return Response({'city': 'لا توجد شاليهات في هذه المدينة'}, status=status.HTTP_400_BAD_REQUEST)

        created = []
        for chalet in chalets:
            data = request.data.copy()
            data.pop('city', None)
            data['chalet'] = chalet.id
            serializer = self.get_serializer(data=data)
            serializer.is_valid(raise_exception=True)
            created.append(serializer.save())

        return Response(
            {
                'count': len(created),
                'results': ExpenseSerializer(created, many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )
