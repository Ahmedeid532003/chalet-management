"use client";

import { useEffect, useState } from "react";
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
import { BookingsScheduleView } from "@/components/bookings/bookings-schedule-view";
import { formatDate, formatNumberInput, parseFormattedNumber, stripNumberFormatting } from "@/lib/utils";
import type { Booking, Chalet } from "@/types";
import { useApp } from "@/contexts/app-context";

const emptyForm = {
  chalet: "", customer_name: "", customer_phone: "", guests_count: "", days_count: "",
  check_in: "", check_out: "", total_amount: "",
  discount: "", deposit: "", security_deposit_amount: "",
  status: "confirmed", notes: "", invoice_image: null as File | null,
};

const addDays = (date: string, days: number) => {
  if (!date || !days) return "";
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(year, month - 1, day + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
};

const getDaysBetween = (start: string, end: string) => {
  if (!start || !end) return "";
  const [startYear, startMonth, startDay] = start.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);
  const diff = Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(startYear, startMonth - 1, startDay);
  return String(Math.max(Math.round(diff / 86400000), 1));
};

export default function BookingsPage() {
  const { formatMoney, formatNumber } = useApp();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [scheduleView, setScheduleView] = useState(false);
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [payingBooking, setPayingBooking] = useState<Booking | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [paymentForm, setPaymentForm] = useState({ amount: "", notes: "" });
  const queryClient = useQueryClient();

  const params: Record<string, string> = {};
  if (search) params.search = search;
  if (unpaidOnly) params.unpaid_only = "true";

  const BOOKINGS_PAGE_SIZE = 50;
  const { data, isLoading } = usePaginatedQuery<Booking>(
    ["bookings"],
    endpoints.bookings,
    page,
    params,
    BOOKINGS_PAGE_SIZE
  );

  const { data: chalets } = useQuery({
    queryKey: ["chalets-all"],
    queryFn: async () => {
      const res = await api.get(`${endpoints.chalets}?page_size=100`);
      return res.data.results as Chalet[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { invoice_image, days_count, total_amount, ...data } = form;
      const days = Math.max(Number(days_count) || 1, 1);
      const totalAmount = parseFormattedNumber(total_amount);
      const payload = {
        ...data,
        chalet: +data.chalet,
        guests_count: Number(data.guests_count) || 1,
        discount: stripNumberFormatting(data.discount) || "0",
        deposit: stripNumberFormatting(data.deposit) || "0",
        security_deposit_amount: stripNumberFormatting(data.security_deposit_amount) || "0",
        nightly_price: (totalAmount / days).toFixed(2),
        check_out: data.check_out || addDays(data.check_in, days),
      };
      if (invoice_image) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => formData.append(key, String(value)));
        formData.append("invoice_image", invoice_image);
        const config = { headers: { "Content-Type": "multipart/form-data" } };
        if (editing) await api.patch(`${endpoints.bookings}${editing.id}/`, formData, config);
        else await api.post(endpoints.bookings, formData, config);
        return;
      }
      if (editing) await api.patch(`${endpoints.bookings}${editing.id}/`, payload);
      else await api.post(endpoints.bookings, payload);
    },
    onSuccess: () => {
      toast.success(editing ? "تم التحديث" : "تم الحجز");
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.bookings}${id}/`),
    onSuccess: () => { toast.success("تم الحذف"); queryClient.invalidateQueries({ queryKey: ["bookings"] }); },
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      if (!payingBooking) return;
      await api.post(`${endpoints.bookings}${payingBooking.id}/pay/`, {
        amount: stripNumberFormatting(paymentForm.amount),
        notes: paymentForm.notes,
      });
    },
    onSuccess: () => {
      toast.success("تم تسجيل السداد");
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      setPaymentDialogOpen(false);
      setPayingBooking(null);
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
  const openEdit = (b: Booking) => {
    setScheduleView(false);
    setEditing(b);
    setCalculatorOpen(false);
    setForm({
      chalet: String(b.chalet), customer_name: b.customer_name || "", customer_phone: b.customer_phone || "",
      guests_count: String(b.guests_count), days_count: String(b.days_count || ""),
      check_in: b.check_in, check_out: b.check_out, total_amount: formatNumberInput(b.total_amount),
      discount: formatNumberInput(b.discount), deposit: formatNumberInput(b.deposit),
      security_deposit_amount: formatNumberInput(b.security_deposit_amount || ""),
      status: b.status, notes: b.notes, invoice_image: null,
    });
    setDialogOpen(true);
  };

  const openPayment = (booking: Booking) => {
    setPayingBooking(booking);
    setPaymentForm({ amount: booking.remaining_amount || "", notes: "" });
    setPaymentDialogOpen(true);
  };

  const openBookingById = async (bookingId: number) => {
    try {
      const res = await api.get<Booking>(`${endpoints.bookings}${bookingId}/`);
      openEdit(res.data);
    } catch {
      toast.error("تعذر فتح الحجز");
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const openId = params.get("open");
    if (!openId) return;
    openBookingById(Number(openId));
    window.history.replaceState({}, "", "/bookings");
  }, []);

  const bookingTotal = parseFormattedNumber(form.total_amount);
  const bookingDiscount = parseFormattedNumber(form.discount);
  const bookingDeposit = parseFormattedNumber(form.deposit);
  const bookingFinalAmount = Math.max(bookingTotal - bookingDiscount, 0);
  const bookingRemainingAmount = Math.max(bookingFinalAmount - bookingDeposit, 0);

  const columns: ColumnDef<Booking>[] = [
    { accessorKey: "customer_name", header: "العميل" },
    { accessorKey: "customer_phone", header: "رقم الهاتف" },
    { accessorKey: "chalet_name", header: "الشاليه" },
    { accessorKey: "check_in", header: "الدخول", cell: ({ row }) => formatDate(row.original.check_in) },
    { accessorKey: "check_out", header: "الخروج", cell: ({ row }) => formatDate(row.original.check_out) },
    { accessorKey: "days_count", header: "الأيام", cell: ({ row }) => formatNumber(row.original.days_count) },
    { accessorKey: "final_amount", header: "المبلغ", cell: ({ row }) => formatMoney(row.original.final_amount) },
    { accessorKey: "deposit", header: "المدفوع", cell: ({ row }) => formatMoney(row.original.deposit) },
    { accessorKey: "security_deposit_amount", header: "التأمين", cell: ({ row }) => formatMoney(row.original.security_deposit_amount || 0) },
    { accessorKey: "remaining_amount", header: "المتبقي", cell: ({ row }) => formatMoney(row.original.remaining_amount) },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(row.original)}><Pencil className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => openPayment(row.original)} disabled={Number(row.original.remaining_amount) <= 0}>سداد</Button>
          <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="حجوزات العملاء"
        description="تسجيل وتأجير الشاليهات للعملاء"
        actionLabel="حجز جديد"
        onAction={openCreate}
        actions={(
          <>
            <Button
              type="button"
              variant={scheduleView ? "default" : "outline"}
              onClick={() => setScheduleView((current) => !current)}
            >
              الحجوزات
            </Button>
            {!scheduleView && (
              <Button
                type="button"
                variant={unpaidOnly ? "default" : "outline"}
                onClick={() => { setUnpaidOnly((current) => !current); setPage(1); }}
              >
                غير مسدد
              </Button>
            )}
          </>
        )}
      />
      {!scheduleView && (
        <Input placeholder="بحث بالعميل أو الشاليه..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="max-w-xs mb-4" />
      )}
      {scheduleView ? (
        <BookingsScheduleView onOpenBooking={openBookingById} />
      ) : (
        <DataTable columns={columns} data={data?.results || []} isLoading={isLoading} page={page} totalPages={data ? Math.ceil(data.count / BOOKINGS_PAGE_SIZE) : 1} onPageChange={setPage} />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "تعديل حجز" : "حجز جديد"}</DialogTitle></DialogHeader>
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
                <SelectTrigger><SelectValue placeholder="اختر الشاليه" /></SelectTrigger>
                <SelectContent>
                  {(chalets || []).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>اسم العميل</Label>
              <Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="اكتب اسم العميل" />
            </div>
            <div>
              <Label>رقم الهاتف</Label>
              <Input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} placeholder="اكتب رقم الهاتف" />
            </div>
            <div>
              <Label>عدد الأيام</Label>
              <Input
                type="number"
                min={1}
                value={form.days_count}
                onChange={(e) => {
                  const value = e.target.value;
                  const days = Number(value);
                  setForm({
                    ...form,
                    days_count: value,
                    check_out: form.check_in && days > 0 ? addDays(form.check_in, days) : form.check_out,
                  });
                }}
              />
            </div>
            <div><Label>المبلغ المطلوب الكلي</Label><Input inputMode="decimal" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: formatNumberInput(e.target.value) })} /></div>
            <div>
              <Label>تاريخ الدخول</Label>
              <Input
                type="date"
                value={form.check_in}
                onChange={(e) => {
                  const checkIn = e.target.value;
                  const days = Number(form.days_count);
                  setForm({
                    ...form,
                    check_in: checkIn,
                    check_out: checkIn && days > 0 ? addDays(checkIn, days) : form.check_out,
                    days_count: days > 0 ? form.days_count : checkIn && form.check_out ? getDaysBetween(checkIn, form.check_out) : form.days_count,
                  });
                }}
              />
            </div>
            <div>
              <Label>تاريخ الخروج</Label>
              <Input
                type="date"
                value={form.check_out}
                onChange={(e) => setForm({ ...form, check_out: e.target.value, days_count: getDaysBetween(form.check_in, e.target.value) })}
              />
            </div>
            <div><Label>الخصم</Label><Input inputMode="decimal" value={form.discount} onChange={(e) => setForm({ ...form, discount: formatNumberInput(e.target.value) })} /></div>
            <div><Label>العربون</Label><Input inputMode="decimal" value={form.deposit} onChange={(e) => setForm({ ...form, deposit: formatNumberInput(e.target.value) })} /></div>
            <div><Label>التأمين (اختياري)</Label><Input inputMode="decimal" value={form.security_deposit_amount} onChange={(e) => setForm({ ...form, security_deposit_amount: formatNumberInput(e.target.value) })} /></div>
            <div className="rounded-lg border bg-muted/50 p-4 sm:col-span-2">
              <p className="text-sm text-muted-foreground">المتبقي على العميل</p>
              <p className="mt-1 text-2xl font-bold text-primary">{formatMoney(bookingRemainingAmount)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                بعد الخصم: {formatMoney(bookingFinalAmount)} • المدفوع: {formatMoney(bookingDeposit)}
              </p>
            </div>
          </div>
          <div className="mt-4"><Label>ملاحظات</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="mt-4"><Label>صورة الفاتورة (اختياري)</Label><Input type="file" accept="image/*" onChange={(e) => setForm({ ...form, invoice_image: e.target.files?.[0] || null })} /></div>
          <p className="text-xs text-muted-foreground mt-2">يتم حساب الأيام والمبلغ والربح تلقائياً • يمنع الحجز المتداخل</p>
          <Button className="mt-4 w-full" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>حفظ الحجز</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>سداد حجز العميل</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              المتبقي: {payingBooking ? formatMoney(payingBooking.remaining_amount) : "-"}
            </p>
            <div><Label>قيمة السداد</Label><Input type="number" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} /></div>
            <div><Label>ملاحظات</Label><Textarea value={paymentForm.notes} onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })} /></div>
            <Button onClick={() => payMutation.mutate()} disabled={payMutation.isPending}>{payMutation.isPending ? "جاري السداد..." : "تسجيل السداد"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
