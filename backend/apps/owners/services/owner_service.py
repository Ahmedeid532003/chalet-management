from apps.owners.models import Owner, OwnerRentalContract, OwnerContractPayment
from apps.notifications.services.notification_service import NotificationService


class OwnerService:
    @staticmethod
    def create_contract(data):
        contract = OwnerRentalContract.objects.create(**data)
        contract.chalet.status = 'rented'
        contract.chalet.save(update_fields=['status'])
        NotificationService.check_owner_contract_expiry(contract)
        return contract

    @staticmethod
    def update_contract(instance, data):
        for key, value in data.items():
            setattr(instance, key, value)
        instance.save()
        NotificationService.check_owner_contract_expiry(instance)
        return instance

    @staticmethod
    def pay_installment(contract, amount, notes=''):
        payment = OwnerContractPayment.objects.create(
            contract=contract,
            amount=amount,
            notes=notes,
        )
        contract.paid_amount += amount
        if contract.paid_amount > contract.total_cost:
            contract.paid_amount = contract.total_cost
        contract.save()
        return payment
