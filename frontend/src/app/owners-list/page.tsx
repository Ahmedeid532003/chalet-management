"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, endpoints } from "@/lib/api";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import type { Owner } from "@/types";

const emptyForm = { name: "", phone: "", email: "", notes: "" };

export default function OwnersListPage() {
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Owner | null>(null);
  const [form, setForm] = useState(emptyForm);
  const queryClient = useQueryClient();

  const { data, isLoading } = usePaginatedQuery<Owner>(["owners"], endpoints.owners, page);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) await api.patch(`${endpoints.owners}${editing.id}/`, form);
      else await api.post(endpoints.owners, form);
    },
    onSuccess: () => {
      toast.success(editing ? "تم تحديث المالك" : "تم إضافة المالك");
      queryClient.invalidateQueries({ queryKey: ["owners"] });
      queryClient.invalidateQueries({ queryKey: ["owners-all"] });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.owners}${id}/`),
    onSuccess: () => {
      toast.success("تم حذف المالك");
      queryClient.invalidateQueries({ queryKey: ["owners"] });
      queryClient.invalidateQueries({ queryKey: ["owners-all"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (owner: Owner) => {
    setEditing(owner);
    setForm({
      name: owner.name,
      phone: owner.phone,
      email: owner.email || "",
      notes: owner.notes || "",
    });
    setDialogOpen(true);
  };

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من حذف هذا المالك؟")) {
      deleteMutation.mutate(id);
    }
  };

  const columns: ColumnDef<Owner>[] = [
    { accessorKey: "name", header: "اسم المالك" },
    { accessorKey: "phone", header: "رقم التليفون" },
    { accessorKey: "email", header: "البريد" },
    { accessorKey: "notes", header: "ملاحظات" },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(row.original)}><Pencil className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="الملاك" description="إضافة المالك ورقم تليفونه لاختياره عند إيجار الشاليه" actionLabel="مالك جديد" onAction={openCreate} />
      <DataTable columns={columns} data={data?.results || []} isLoading={isLoading} page={page} totalPages={data ? Math.ceil(data.count / 20) : 1} onPageChange={setPage} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "تعديل مالك" : "مالك جديد"}</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div><Label>اسم المالك</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>رقم التليفون</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><Label>البريد (اختياري)</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label>ملاحظات</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>{saveMutation.isPending ? "جاري الحفظ..." : "حفظ"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
