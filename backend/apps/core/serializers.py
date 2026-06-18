from rest_framework import serializers

from apps.core.models import CapitalVaultEntry, OutgoingEntry


class CapitalVaultEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = CapitalVaultEntry
        fields = ['id', 'amount', 'note', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']


class OutgoingEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = OutgoingEntry
        fields = ['id', 'amount', 'note', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']
