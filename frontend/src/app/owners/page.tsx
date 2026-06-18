"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { Calculator as CalculatorIcon, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, endpoints } from "@/lib/api";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Calculator } from "@/components/shared/calculator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { formatDate, formatNumberInput, parseFormattedNumber, stripNumberFormatting } from "@/lib/utils";
import type { OwnerContract, Chalet, Owner } from "@/types";
import { useApp } from "@/contexts/app-context";

const emptyForm = {
  chalet: "", owner: "", daily_rate: "",
  start_date: "", end_date: "",
  payment_method: "cash",
  paid_amount: "", installments_count: "",
  installment_due_dates: [] as string[],
  installment_amounts: [] as string[],
  security_deposit_amount: "", security_deposit_paid: "",
  security_deposit_note: "يسترد التأمين عند استلام الوحدة",
  notes: "", invoice_image: null as File | null,
};

export default function OwnersPage() {
  const { formatMoney, formatNumber } = useApp();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OwnerContract | null>(null);
  const [payingContract, setPayingContract] = useState<OwnerContract | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [paymentForm, setPaymentForm] = useState({ amount: "", notes: "" });
  const queryClient = useQueryClient();

  const { data, isLoading } = usePaginatedQuery<OwnerContract>(["contracts"], endpoints.contracts, page);

  const { data: chalets } = useQuery({
    queryKey: ["chalets-all"],
    queryFn: async () => (await api.get(`${endpoints.chalets}?page_size=100`)).data.results as Chalet[],
  });

  const { data: owners } = useQuery({
    queryKey: ["owners-all"],
    queryFn: async () => (await api.get(`${endpoints.owners}?page_size=100`)).data.results as Owner[],
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { invoice_image, ...data } = form;
      const payload = {
        ...data,
        chalet: +data.chalet,
        owner: +data.owner,
        daily_rate: stripNumberFormatting(data.daily_rate) || "0",
        paid_amount: stripNumberFormatting(data.paid_amount) || "0",
        installments_count: data.installments_count || "1",
        installment_due_dates: data.installment_due_dates.slice(0, Number(data.installments_count) || 1),
        installment_amounts: data.installment_amounts.slice(0, Number(data.installments_count) || 1).map((amount) => stripNumberFormatting(amount) || "0"),
        security_deposit_amount: stripNumberFormatting(data.security_deposit_amount) || "0",
        security_deposit_paid: stripNumberFormatting(data.security_deposit_paid) || "0",
      };
      if (invoice_image) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => formData.append(key, String(value)));
        formData.append("invoice_image", invoice_image);
        const config = { headers: { "Content-Type": "multipart/form-data" } };
        if (editing) await api.patch(`${endpoints.contracts}${editing.id}/`, formData, config);
        else await api.post(endpoints.contracts, formData, config);
        return;
      }
      if (editing) await api.patch(`${endpoints.contracts}${editing.id}/`, payload);
      else await api.post(endpoints.contracts, payload);
    },
    onSuccess: () => {
      toast.success(editing ? "تم التحديث" : "تم التسجيل");
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.contracts}${id}/`),
    onSuccess: () => { toast.success("تم الحذف"); queryClient.invalidateQueries({ queryKey: ["contracts"] }); },
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      if (!payingContract) return;
      await api.post(`${endpoints.contracts}${payingContract.id}/pay_installment/`, {
        ...paymentForm,
        amount: stripNumberFormatting(paymentForm.amount),
      });
    },
    onSuccess: () => {
      toast.success("تم سداد الدفعة");
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      setPaymentDialogOpen(false);
      setPayingContract(null);
      setPaymentForm({ amount: "", notes: "" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من الحذف؟")) {
      deleteMutation.mutate(id);
    }
  };

  const openCreate = () => { setEditing(null); setForm(emptyForm); setCalculatorOpen(false); setDialogOpen(true); };
  const openEdit = (c: OwnerContract) => {
    setEditing(c);
    setCalculatorOpen(false);
    setForm({
      chalet: String(c.chalet), owner: String(c.owner),
      daily_rate: formatNumberInput(c.daily_rate), start_date: c.start_date, end_date: c.end_date,
      payment_method: c.payment_method,
      paid_amount: formatNumberInput(c.paid_amount), installments_count: String(c.installments_count || ""),
      installment_due_dates: c.installment_due_dates || [],
      installment_amounts: (c.installment_amounts || []).map((amount) => formatNumberInput(amount)),
      security_deposit_amount: formatNumberInput(c.security_deposit_amount || ""),
      security_deposit_paid: formatNumberInput(c.security_deposit_paid || ""),
      security_deposit_note: c.security_deposit_note || "يسترد التأمين عند استلام الوحدة",
      notes: c.notes, invoice_image: null,
    });
    setDialogOpen(true);
  };

  const openPayment = (contract: OwnerContract) => {
    setPayingContract(contract);
    setPaymentForm({ amount: formatNumberInput(contract.next_installment_amount || ""), notes: "" });
    setPaymentDialogOpen(true);
  };

  const updateInstallmentsCount = (value: string) => {
    const count = Number(value) || 0;
    setForm((current) => ({
      ...current,
      installments_count: value,
      installment_due_dates: Array.from({ length: count }, (_, index) => current.installment_due_dates[index] || ""),
      installment_amounts: Array.from({ length: count }, (_, index) => current.installment_amounts[index] || ""),
    }));
  };

  const updateInstallmentDueDate = (index: number, value: string) => {
    setForm((current) => {
      const dates = [...current.installment_due_dates];
      dates[index] = value;
      return { ...current, installment_due_dates: dates };
    });
  };

  const updateInstallmentAmount = (index: number, value: string) => {
    setForm((current) => {
      const amounts = [...current.installment_amounts];
      amounts[index] = formatNumberInput(value);
      return { ...current, installment_amounts: amounts };
    });
  };

  const ownerTotalAmount = parseFormattedNumber(form.daily_rate);
  const ownerPaidAmount = parseFormattedNumber(form.paid_amount);
  const ownerRemainingAmount = Math.max(ownerTotalAmount - ownerPaidAmount, 0);

  const columns: ColumnDef<OwnerContract>[] = [
    { accessorKey: "owner_name", header: "المالك" },
    { accessorKey: "chalet_name", header: "الشاليه" },
    { accessorKey: "start_date", header: "البداية", cell: ({ row }) => formatDate(row.original.start_date) },
    { accessorKey: "end_date", header: "النهاية", cell: ({ row }) => formatDate(row.original.end_date) },
    { accessorKey: "days_count", header: "الأيام", cell: ({ row }) => formatNumber(row.original.days_count) },
    { accessorKey: "total_cost", header: "الإجمالي", cell: ({ row }) => formatMoney(row.original.total_cost) },
    { accessorKey: "installments_count", header: "الأجزاء", cell: ({ row }) => formatNumber(row.original.installments_count) },
    {
      accessorKey: "next_installment_due_date",
      header: "موعد الدفعة القادمة",
      cell: ({ row }) => row.original.next_installment_due_date ? formatDate(row.original.next_installment_due_date) : "-",
    },
    { accessorKey: "paid_amount", header: "المدفوع", cell: ({ row }) => formatMoney(row.original.paid_amount) },
    { accessorKey: "remaining_amount", header: "المتبقي", cell: ({ row }) => formatMoney(row.original.remaining_amount) },
    { accessorKey: "security_deposit_paid", header: "التأمين", cell: ({ row }) => formatMoney(row.original.security_deposit_paid) },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(row.original)}><Pencil className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => openPayment(row.original)} disabled={row.original.remaining_amount <= 0}>سداد جزء</Button>
          <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="إيجار الشاليهات من الملاك" description="تسجيل عقود الاستئجار من الملاك" actionLabel="عقد جديد" onAction={openCreate} />
      <DataTable columns={columns} data={data?.results || []} isLoading={isLoading} page={page} totalPages={data ? Math.ceil(data.count / 20) : 1} onPageChange={setPage} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "تعديل عقد" : "عقد إيجار جديد"}</DialogTitle></DialogHeader>
          <Button
            type="button"
            variant="outline"
            className="mb-4 w-full sm:w-auto"
            onClick={() => setCalculatorOpen((current) => !current)}
          >
            <CalculatorIcon className="ml-2 h-4 w-4" />
            {calculatorOpen ? "إغلاق الآلة الحاسبة" : "فتح الآلة الحاسبة"}
          </Button>
          {calculatorOpen && (
            <div className="mb-4 rounded-xl border bg-background p-4 shadow-sm">
              <Calculator />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>الشاليه</Label>
              <Select value={form.chalet} onValueChange={(v) => setForm({ ...form, chalet: v })}>
                <SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger>
                <SelectContent>{(chalets || []).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>المالك</Label>
              <Select value={form.owner} onValueChange={(v) => setForm({ ...form, owner: v })}>
                <SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger>
                <SelectContent>{(owners || []).map((o) => <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>إجمالي المطلوب للمالك</Label><Input inputMode="decimal" value={form.daily_rate} onChange={(e) => setForm({ ...form, daily_rate: formatNumberInput(e.target.value) })} /></div>
            <div><Label>المدفوع من الإجمالي</Label><Input inputMode="decimal" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: formatNumberInput(e.target.value) })} /></div>
            <div className="rounded-lg border bg-muted/50 p-4 sm:col-span-2">
              <p className="text-sm text-muted-foreground">المتبقي للمالك</p>
              <p className="mt-1 text-2xl font-bold text-primary">{formatMoney(ownerRemainingAmount)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                الإجمالي: {formatMoney(ownerTotalAmount)} • المدفوع: {formatMoney(ownerPaidAmount)}
              </p>
            </div>
            <div>
              <Label>دفع الإيجار على كام جزء؟</Label>
              <Select value={form.installments_count} onValueChange={updateInstallmentsCount}>
                <SelectTrigger><SelectValue placeholder="اختر عدد الأجزاء" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">جزء واحد</SelectItem>
                  <SelectItem value="2">جزئين</SelectItem>
                  <SelectItem value="3">3 أجزاء</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.installment_due_dates.map((date, index) => (
              <div key={index} className="grid gap-3 rounded-lg border p-3 sm:col-span-2 sm:grid-cols-2">
                <div>
                  <Label>موعد سداد الجزء {index + 1}</Label>
                  <Input type="date" value={date} onChange={(e) => updateInstallmentDueDate(index, e.target.value)} />
                </div>
                <div>
                  <Label>مبلغ الجزء {index + 1}</Label>
                  <Input inputMode="decimal" value={form.installment_amounts[index] || ""} onChange={(e) => updateInstallmentAmount(index, e.target.value)} />
                </div>
              </div>
            ))}
            <div><Label>قيمة التأمين</Label><Input inputMode="decimal" value={form.security_deposit_amount} onChange={(e) => setForm({ ...form, security_deposit_amount: formatNumberInput(e.target.value) })} /></div>
            <div><Label>سداد التأمين</Label><Input inputMode="decimal" value={form.security_deposit_paid} onChange={(e) => setForm({ ...form, security_deposit_paid: formatNumberInput(e.target.value) })} /></div>
            <div><Label>تاريخ البداية</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div><Label>تاريخ النهاية</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            <div>
              <Label>طريقة الدفع</Label>
              <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">نقدي</SelectItem>
                  <SelectItem value="transfer">تحويل</SelectItem>
                  <SelectItem value="check">شيك</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-4"><Label>ملاحظة التأمين</Label><Textarea value={form.security_deposit_note} onChange={(e) => setForm({ ...form, security_deposit_note: e.target.value })} /></div>
          <div className="mt-4"><Label>ملاحظات</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="mt-4"><Label>صورة الفاتورة (اختياري)</Label><Input type="file" accept="image/*" onChange={(e) => setForm({ ...form, invoice_image: e.target.files?.[0] || null })} /></div>
          <p className="text-xs text-muted-foreground mt-2">إجمالي المطلوب هو كامل المبلغ المستحق للمالك، ويتم خصم المدفوع منه لحساب المتبقي.</p>
          <Button className="mt-4 w-full" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>حفظ</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>سداد جزء من إيجار المالك</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              المتبقي: {payingContract ? formatMoney(payingContract.remaining_amount) : "-"}
            </p>
            {payingContract?.next_installment_due_date && (
              <p className="text-sm text-muted-foreground">
                موعد الدفعة الحالية: {formatDate(payingContract.next_installment_due_date)}
              </p>
            )}
            <div><Label>قيمة الدفعة</Label><Input inputMode="decimal" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: formatNumberInput(e.target.value) })} /></div>
            <div><Label>ملاحظات</Label><Textarea value={paymentForm.notes} onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })} /></div>
            <Button onClick={() => payMutation.mutate()} disabled={payMutation.isPending}>{payMutation.isPending ? "جاري السداد..." : "تسجيل السداد"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
