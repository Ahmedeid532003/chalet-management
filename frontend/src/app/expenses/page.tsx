"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, endpoints } from "@/lib/api";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { formatDate } from "@/lib/utils";
import type { Expense, Chalet } from "@/types";
import { useApp } from "@/contexts/app-context";

const EXPENSE_TYPES = [
  { value: "maintenance", label: "صيانة" },
  { value: "electricity", label: "كهرباء" },
  { value: "water", label: "مياه" },
  { value: "cleaning", label: "تنظيف" },
  { value: "internet", label: "إنترنت" },
  { value: "salaries", label: "مرتبات" },
  { value: "plumbing", label: "سباكة" },
  { value: "electrical_repair", label: "تصليح كهرباء" },
  { value: "ac_repair", label: "تصليح تكييف" },
  { value: "security_expense", label: "مصاريف أمن" },
  { value: "inquiry_expense", label: "مصاريف استعلام" },
  { value: "plumbing_expense", label: "مصاريف سباكة" },
  { value: "carpentry_repair", label: "تصليح نجارة" },
  { value: "cleaning_expense", label: "مصاريف نضافة" },
  { value: "products_purchase", label: "شراء منتجات" },
  { value: "other", label: "بند آخر" },
];

const emptyForm = {
  target_scope: "chalet",
  chalet: "",
  city: "",
  expense_type: "maintenance",
  custom_expense_type: "",
  amount: "",
  date: "",
  notes: "",
  invoice_image: null as File | null,
};

export default function ExpensesPage() {
  const { formatMoney } = useApp();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState(emptyForm);
  const queryClient = useQueryClient();

  const { data, isLoading } = usePaginatedQuery<Expense>(["expenses"], endpoints.expenses, page);

  const { data: chalets } = useQuery({
    queryKey: ["chalets-all"],
    queryFn: async () => (await api.get(`${endpoints.chalets}?page_size=100`)).data.results as Chalet[],
  });

  const cities = Array.from(new Set((chalets || []).map((c) => c.city).filter(Boolean)));

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (form.expense_type === "other" && !form.custom_expense_type.trim()) {
        throw new Error("اكتب اسم البند الآخر");
      }
      const { invoice_image, target_scope, city, ...formDataValues } = form;
      const payload = {
        ...formDataValues,
        ...(target_scope === "chalet" ? { chalet: +formDataValues.chalet } : { city }),
        amount: formDataValues.amount || "0",
        custom_expense_type: formDataValues.expense_type === "other" ? formDataValues.custom_expense_type.trim() : "",
      };
      const url = target_scope === "group" ? `${endpoints.expenses}create_for_city/` : endpoints.expenses;
      if (invoice_image) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => formData.append(key, String(value)));
        formData.append("invoice_image", invoice_image);
        const config = { headers: { "Content-Type": "multipart/form-data" } };
        if (editing) await api.patch(`${endpoints.expenses}${editing.id}/`, formData, config);
        else await api.post(url, formData, config);
        return;
      }
      if (editing) await api.patch(`${endpoints.expenses}${editing.id}/`, payload);
      else await api.post(url, payload);
    },
    onSuccess: () => {
      toast.success(editing ? "تم التحديث" : "تم الإضافة");
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.expenses}${id}/`),
    onSuccess: () => { toast.success("تم الحذف"); queryClient.invalidateQueries({ queryKey: ["expenses"] }); },
  });

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من الحذف؟")) {
      deleteMutation.mutate(id);
    }
  };

  const columns: ColumnDef<Expense>[] = [
    { accessorKey: "chalet_name", header: "الشاليه" },
    { accessorKey: "expense_type_display", header: "النوع" },
    { accessorKey: "amount", header: "المبلغ", cell: ({ row }) => formatMoney(row.original.amount) },
    { accessorKey: "date", header: "التاريخ", cell: ({ row }) => formatDate(row.original.date) },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => { setEditing(row.original); setForm({ target_scope: "chalet", chalet: String(row.original.chalet), city: "", expense_type: row.original.expense_type, custom_expense_type: row.original.custom_expense_type || "", amount: row.original.amount, date: row.original.date, notes: row.original.notes, invoice_image: null }); setDialogOpen(true); }}><Pencil className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="إدارة المصروفات" description="مصروفات الشاليهات" actionLabel="مصروف جديد" onAction={() => { setEditing(null); setForm(emptyForm); setDialogOpen(true); }} />
      <DataTable columns={columns} data={data?.results || []} isLoading={isLoading} page={page} totalPages={data ? Math.ceil(data.count / 20) : 1} onPageChange={setPage} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "تعديل مصروف" : "مصروف جديد"}</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>نوع التسجيل</Label>
              <Select value={form.target_scope} onValueChange={(v) => setForm({ ...form, target_scope: v, chalet: "", city: "" })} disabled={!!editing}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="chalet">شاليه معين</SelectItem>
                  <SelectItem value="group">مجموعة حسب المدينة</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.target_scope === "chalet" ? (
              <div>
                <Label>الشاليه</Label>
                <Select value={form.chalet} onValueChange={(v) => setForm({ ...form, chalet: v })}>
                  <SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger>
                  <SelectContent>{(chalets || []).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            ) : (
              <div>
                <Label>المدينة</Label>
                <Select value={form.city} onValueChange={(v) => setForm({ ...form, city: v })}>
                  <SelectTrigger><SelectValue placeholder="اختر المدينة" /></SelectTrigger>
                  <SelectContent>{cities.map((city) => <SelectItem key={city} value={city}>{city}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>نوع المصروف</Label>
              <Select value={form.expense_type} onValueChange={(v) => setForm({ ...form, expense_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{EXPENSE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.expense_type === "other" && (
              <div>
                <Label>اسم البند</Label>
                <Input value={form.custom_expense_type} onChange={(e) => setForm({ ...form, custom_expense_type: e.target.value })} placeholder="اكتب اسم البند" />
              </div>
            )}
            <div><Label>المبلغ</Label><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div><Label>التاريخ</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div><Label>ملاحظات</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div><Label>صورة الفاتورة (اختياري)</Label><Input type="file" accept="image/*" onChange={(e) => setForm({ ...form, invoice_image: e.target.files?.[0] || null })} /></div>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>حفظ</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
