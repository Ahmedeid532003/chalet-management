"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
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
import { formatDate, formatNumberInput, stripNumberFormatting } from "@/lib/utils";
import { useApp } from "@/contexts/app-context";
import type { OutgoingEntry } from "@/types";

const emptyForm = { amount: "", note: "" };

export default function OutgoingsPage() {
  const { formatMoney, formatNumber } = useApp();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OutgoingEntry | null>(null);
  const [form, setForm] = useState(emptyForm);
  const queryClient = useQueryClient();

  const { data, isLoading } = usePaginatedQuery<OutgoingEntry>(["outgoings"], endpoints.outgoings, page);

  const { data: summary } = useQuery({
    queryKey: ["outgoings-summary"],
    queryFn: async () => (await api.get(`${endpoints.outgoings}summary/`)).data as { total: number; count: number },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        amount: stripNumberFormatting(form.amount) || "0",
        note: form.note,
      };
      if (editing) {
        await api.patch(`${endpoints.outgoings}${editing.id}/`, payload);
      } else {
        await api.post(endpoints.outgoings, payload);
      }
    },
    onSuccess: () => {
      toast.success(editing ? "تم التعديل" : "تم تسجيل الخرج");
      queryClient.invalidateQueries({ queryKey: ["outgoings"] });
      queryClient.invalidateQueries({ queryKey: ["outgoings-summary"] });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.outgoings}${id}/`),
    onSuccess: () => {
      toast.success("تم الحذف");
      queryClient.invalidateQueries({ queryKey: ["outgoings"] });
      queryClient.invalidateQueries({ queryKey: ["outgoings-summary"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (entry: OutgoingEntry) => {
    setEditing(entry);
    setForm({
      amount: formatNumberInput(entry.amount),
      note: entry.note || "",
    });
    setDialogOpen(true);
  };

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من الحذف؟")) {
      deleteMutation.mutate(id);
    }
  };

  const columns: ColumnDef<OutgoingEntry>[] = [
    { accessorKey: "amount", header: "المبلغ", cell: ({ row }) => formatMoney(row.original.amount) },
    { accessorKey: "note", header: "الملاحظة", cell: ({ row }) => row.original.note || "-" },
    { accessorKey: "created_at", header: "التاريخ", cell: ({ row }) => formatDate(row.original.created_at) },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(row.original)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)} disabled={deleteMutation.isPending}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="الخوارج"
        description="تسجيل مصاريف عامة مستقلة"
        actionLabel="تسجيل خرج"
        onAction={openCreate}
      />

      <Card className="mb-4">
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground">إجمالي الخوارج</p>
          <p className="mt-2 text-3xl font-bold text-destructive">{formatMoney(summary?.total ?? 0)}</p>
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
          <DialogHeader>
            <DialogTitle>{editing ? "تعديل خرج" : "تسجيل خرج جديد"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>المبلغ</Label>
              <Input
                inputMode="decimal"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: formatNumberInput(event.target.value) })}
              />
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
