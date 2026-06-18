"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { api, endpoints } from "@/lib/api";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import type { Chalet, PaginatedResponse } from "@/types";
import { useApp } from "@/contexts/app-context";

const STATUS_MAP: Record<string, { label: string; variant: "success" | "warning" | "secondary" }> = {
  available: { label: "متاح", variant: "success" },
  rented: { label: "مؤجر", variant: "warning" },
  maintenance: { label: "صيانة", variant: "secondary" },
};

const FEATURES = [
  { id: "pool", label: "حمام سباحة" },
  { id: "wifi", label: "واي فاي" },
  { id: "ac", label: "تكييف" },
  { id: "kitchen", label: "مطبخ" },
  { id: "sea_view", label: "بحر" },
  { id: "parking", label: "موقف" },
  { id: "bbq", label: "شواية" },
  { id: "garden", label: "حديقة" },
];

const emptyForm = {
  name: "", code: "", location: "", city: "", description: "",
  rooms_count: "", bathrooms_count: "", capacity: "",
  status: "available", features: [] as string[], notes: "", nightly_price: "",
  invoice_image: null as File | null,
};

export default function ChaletsPage() {
  const { formatMoney } = useApp();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Chalet | null>(null);
  const [selectedChalet, setSelectedChalet] = useState<Chalet | null>(null);
  const [returningChalet, setReturningChalet] = useState<Chalet | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [returnForm, setReturnForm] = useState({ security_deposit_refunded_amount: "", notes: "" });
  const queryClient = useQueryClient();

  const params: Record<string, string> = {};
  if (search) params.search = search;
  if (statusFilter) params.status = statusFilter;

  const { data, isLoading } = usePaginatedQuery<Chalet>(["chalets"], endpoints.chalets, page, params);

  const { data: chaletDetails, isLoading: isDetailsLoading } = useQuery({
    queryKey: ["chalet-profit", selectedChalet?.id],
    queryFn: async () => {
      const res = await api.get(`${endpoints.chalets}${selectedChalet?.id}/profit/`);
      return res.data as {
        chalet_name: string;
        total_revenue: number;
        owner_cost: number;
        total_expenses: number;
        net_profit: number;
        bookings: { id: number; customer_name: string; check_in: string; check_out: string; final_amount: number; profit: number }[];
        owner_contracts: { id: number; owner_name: string; start_date: string; end_date: string; total_cost: number; daily_rate: number }[];
        expenses: { id: number; expense_type: string; amount: number; date: string }[];
      };
    },
    enabled: detailsOpen && !!selectedChalet,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { invoice_image, ...data } = form;
      const payload = {
        ...data,
        rooms_count: data.rooms_count || "1",
        bathrooms_count: data.bathrooms_count || "1",
        capacity: data.capacity || "4",
        nightly_price: data.nightly_price || "0",
      };
      if (invoice_image) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => formData.append(key, Array.isArray(value) ? JSON.stringify(value) : String(value)));
        formData.append("invoice_image", invoice_image);
        const config = { headers: { "Content-Type": "multipart/form-data" } };
        if (editing) await api.patch(`${endpoints.chalets}${editing.id}/`, formData, config);
        else await api.post(endpoints.chalets, formData, config);
        return;
      }
      if (editing) {
        await api.patch(`${endpoints.chalets}${editing.id}/`, payload);
      } else {
        await api.post(endpoints.chalets, payload);
      }
    },
    onSuccess: () => {
      toast.success(editing ? "تم التحديث" : "تم الإضافة");
      queryClient.invalidateQueries({ queryKey: ["chalets"] });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.chalets}${id}/`),
    onSuccess: () => {
      toast.success("تم الحذف");
      queryClient.invalidateQueries({ queryKey: ["chalets"] });
    },
  });

  const returnToOwnerMutation = useMutation({
    mutationFn: async () => {
      if (!returningChalet) return;
      await api.post(`${endpoints.chalets}${returningChalet.id}/return_to_owner/`, returnForm);
    },
    onSuccess: () => {
      toast.success("تم تسليم الوحدة للمالك");
      queryClient.invalidateQueries({ queryKey: ["chalets"] });
      setReturnDialogOpen(false);
      setReturningChalet(null);
      setReturnForm({ security_deposit_refunded_amount: "", notes: "" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من الحذف؟")) {
      deleteMutation.mutate(id);
    }
  };

  const openReturnToOwner = (chalet: Chalet) => {
    if (!window.confirm("هل أنت متأكد من تسليم الوحدة للمالك؟ تأكد من استرداد دفعة التأمين أو تسجيل المبلغ المسترد فعلياً.")) {
      return;
    }
    setReturningChalet(chalet);
    setReturnForm({ security_deposit_refunded_amount: "", notes: "" });
    setReturnDialogOpen(true);
  };

  const openCreate = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true); };
  const openEdit = (c: Chalet) => {
    setEditing(c);
    setForm({
      name: c.name, code: c.code, location: c.location, city: c.city,
      description: c.description, rooms_count: String(c.rooms_count),
      bathrooms_count: String(c.bathrooms_count), capacity: String(c.capacity),
      status: c.status, features: c.features || [], notes: c.notes,
      nightly_price: c.nightly_price, invoice_image: null,
    });
    setDialogOpen(true);
  };

  const toggleFeature = (id: string) => {
    setForm((f) => ({
      ...f,
      features: f.features.includes(id) ? f.features.filter((x) => x !== id) : [...f.features, id],
    }));
  };

  const columns: ColumnDef<Chalet>[] = [
    { accessorKey: "code", header: "الكود" },
    { accessorKey: "name", header: "الاسم" },
    { accessorKey: "city", header: "المدينة" },
    {
      accessorKey: "status",
      header: "الحالة",
      cell: ({ row }) => {
        const s = STATUS_MAP[row.original.status];
        return <Badge variant={s?.variant}>{s?.label || row.original.status}</Badge>;
      },
    },
    {
      accessorKey: "nightly_price",
      header: "سعر الليلة",
      cell: ({ row }) => formatMoney(row.original.nightly_price),
    },
    {
      id: "actions",
      header: "إجراءات",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => { setSelectedChalet(row.original); setDetailsOpen(true); }}><Eye className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => openEdit(row.original)}><Pencil className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => openReturnToOwner(row.original)}>تسليم للمالك</Button>
          <Button variant="ghost" size="icon" onClick={() => confirmDelete(row.original.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ),
    },
  ];

  const totalPages = data ? Math.ceil(data.count / 20) : 1;

  return (
    <div>
      <PageHeader title="إدارة الشاليهات" description="إضافة وتعديل وحذف الشاليهات" actionLabel="إضافة شاليه" onAction={openCreate} />
      <div className="flex flex-wrap gap-3 mb-4">
        <Input placeholder="بحث..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="max-w-xs" />
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="الحالة" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">الكل</SelectItem>
            <SelectItem value="available">متاح</SelectItem>
            <SelectItem value="rented">مؤجر</SelectItem>
            <SelectItem value="maintenance">صيانة</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <DataTable columns={columns} data={data?.results || []} isLoading={isLoading} page={page} totalPages={totalPages} onPageChange={setPage} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "تعديل شاليه" : "إضافة شاليه"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>الاسم</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>الكود</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div><Label>الموقع</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><Label>المدينة</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div><Label>الغرف</Label><Input type="number" value={form.rooms_count} onChange={(e) => setForm({ ...form, rooms_count: e.target.value })} /></div>
            <div><Label>الحمامات</Label><Input type="number" value={form.bathrooms_count} onChange={(e) => setForm({ ...form, bathrooms_count: e.target.value })} /></div>
            <div><Label>عدد الأفراد</Label><Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
            <div>
              <Label>الحالة</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">متاح</SelectItem>
                  <SelectItem value="rented">مؤجر</SelectItem>
                  <SelectItem value="maintenance">صيانة</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-4">
            <Label>المميزات</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {FEATURES.map((f) => (
                <button key={f.id} type="button" onClick={() => toggleFeature(f.id)}
                  className={`rounded-full px-3 py-1 text-sm border transition-colors ${form.features.includes(f.id) ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4"><Label>الوصف</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="mt-4"><Label>ملاحظات</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="mt-4">
            <Label>صورة الفاتورة (اختياري)</Label>
            <Input type="file" accept="image/*" onChange={(e) => setForm({ ...form, invoice_image: e.target.files?.[0] || null })} />
          </div>
          <Button className="mt-4 w-full" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "جاري الحفظ..." : "حفظ"}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>تاريخ الشاليه: {selectedChalet?.name}</DialogTitle></DialogHeader>
          {isDetailsLoading ? (
            <p className="text-muted-foreground">جاري التحميل...</p>
          ) : chaletDetails ? (
            <div className="space-y-6">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">إيجار العملاء</p><p className="font-bold text-emerald-600">{formatMoney(chaletDetails.total_revenue)}</p></div>
                <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">إيجار المالك</p><p className="font-bold text-amber-600">{formatMoney(chaletDetails.owner_cost)}</p></div>
                <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">المصاريف</p><p className="font-bold text-red-600">{formatMoney(chaletDetails.total_expenses)}</p></div>
                <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">صافي الربح</p><p className="font-bold text-primary">{formatMoney(chaletDetails.net_profit)}</p></div>
              </div>

              <section>
                <h3 className="mb-2 font-semibold">إيجار المالك</h3>
                <div className="space-y-2">
                  {chaletDetails.owner_contracts.map((c) => (
                    <div key={c.id} className="flex justify-between rounded-lg border p-3">
                      <span>{c.owner_name} • {c.start_date} إلى {c.end_date}</span>
                      <span className="font-semibold">{formatMoney(c.total_cost)}</span>
                    </div>
                  ))}
                  {!chaletDetails.owner_contracts.length && <p className="text-sm text-muted-foreground">لا توجد عقود مالك</p>}
                </div>
              </section>

              <section>
                <h3 className="mb-2 font-semibold">حجوزات العملاء</h3>
                <div className="space-y-2">
                  {chaletDetails.bookings.map((b) => (
                    <div key={b.id} className="flex justify-between rounded-lg border p-3">
                      <span>{b.customer_name} • {b.check_in} إلى {b.check_out}</span>
                      <span className="font-semibold">{formatMoney(b.final_amount)}</span>
                    </div>
                  ))}
                  {!chaletDetails.bookings.length && <p className="text-sm text-muted-foreground">لا توجد حجوزات</p>}
                </div>
              </section>

              <section>
                <h3 className="mb-2 font-semibold">المصاريف</h3>
                <div className="space-y-2">
                  {chaletDetails.expenses.map((e) => (
                    <div key={e.id} className="flex justify-between rounded-lg border p-3">
                      <span>{e.expense_type} • {e.date}</span>
                      <span className="font-semibold">{formatMoney(e.amount)}</span>
                    </div>
                  ))}
                  {!chaletDetails.expenses.length && <p className="text-sm text-muted-foreground">لا توجد مصاريف</p>}
                </div>
              </section>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>تسليم الوحدة للمالك: {returningChalet?.name}</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              سجل مبلغ التأمين الذي تم استرداده فعلياً. إذا استرديت جزء أقل من المدفوع، اكتب القيمة الأقل وسبب الخصم في الملاحظات.
            </p>
            <div>
              <Label>قيمة التأمين المستردة</Label>
              <Input
                type="number"
                value={returnForm.security_deposit_refunded_amount}
                onChange={(e) => setReturnForm({ ...returnForm, security_deposit_refunded_amount: e.target.value })}
              />
            </div>
            <div>
              <Label>ملاحظات التسليم / سبب خصم جزء من التأمين</Label>
              <Textarea value={returnForm.notes} onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })} />
            </div>
            <Button onClick={() => returnToOwnerMutation.mutate()} disabled={returnToOwnerMutation.isPending}>
              {returnToOwnerMutation.isPending ? "جاري التسجيل..." : "تأكيد تسليم الوحدة"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
