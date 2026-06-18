"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, endpoints } from "@/lib/api";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { formatDate } from "@/lib/utils";
import { useApp } from "@/contexts/app-context";
import type { CapitalVaultEntry } from "@/types";

const emptyForm = { amount: "", note: "" };

export default function CapitalVaultPage() {
  const { formatMoney, formatNumber } = useApp();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const queryClient = useQueryClient();

  const { data, isLoading } = usePaginatedQuery<CapitalVaultEntry>(["capital-vault"], endpoints.capitalVault, page);

  const { data: summary } = useQuery({
    queryKey: ["capital-vault-summary"],
    queryFn: async () => (await api.get(`${endpoints.capitalVault}summary/`)).data as { total: number; count: number },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      await api.post(endpoints.capitalVault, {
        amount: form.amount || "0",
        note: form.note,
      });
    },
    onSuccess: () => {
      toast.success("تم إضافة المبلغ للخزنة");
      queryClient.invalidateQueries({ queryKey: ["capital-vault"] });
      queryClient.invalidateQueries({ queryKey: ["capital-vault-summary"] });
      setDialogOpen(false);
      setForm(emptyForm);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.capitalVault}${id}/`),
    onSuccess: () => {
      toast.success("تم حذف الحركة");
      queryClient.invalidateQueries({ queryKey: ["capital-vault"] });
      queryClient.invalidateQueries({ queryKey: ["capital-vault-summary"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من حذف هذه الحركة؟")) {
      deleteMutation.mutate(id);
    }
  };

  const columns: ColumnDef<CapitalVaultEntry>[] = [
    { accessorKey: "amount", header: "المبلغ", cell: ({ row }) => formatMoney(row.original.amount) },
    { accessorKey: "note", header: "الملاحظة", cell: ({ row }) => row.original.note || "-" },
    { accessorKey: "created_at", header: "تاريخ الإضافة", cell: ({ row }) => formatDate(row.original.created_at) },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="خزنة رأس المال"
        description="تسجيل مبالغ رأس المال بشكل مستقل"
        actionLabel="إضافة مبلغ"
        onAction={() => {
          setForm(emptyForm);
          setDialogOpen(true);
        }}
      />

      <Card className="mb-4">
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground">إجمالي خزنة رأس المال</p>
          <p className="mt-2 text-3xl font-bold text-primary">{formatMoney(summary?.total ?? 0)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            عدد الحركات: {formatNumber(summary?.count ?? 0)}
          </p>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={data?.results || []}
        isLoading={isLoading}
        page={page}
        totalPages={data ? Math.ceil(data.count / 20) : 1}
        onPageChange={setPage}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>إضافة مبلغ للخزنة</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>المبلغ</Label>
              <Input type="number" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
            </div>
            <div>
              <Label>ملاحظة</Label>
              <Textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            </div>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "جاري الحفظ..." : "حفظ"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
