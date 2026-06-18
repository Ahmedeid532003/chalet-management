"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer, FileSpreadsheet } from "lucide-react";
import { api, endpoints } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/contexts/app-context";
import type { Chalet } from "@/types";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const REPORT_TYPES = [
  { value: "profit", label: "تقرير الأرباح" },
  { value: "bookings", label: "تقرير الحجوزات" },
  { value: "expenses", label: "تقرير المصروفات" },
  { value: "occupancy", label: "تقرير الإشغال" },
];

export default function ReportsPage() {
  const { formatMoney, formatNumber } = useApp();
  const [reportType, setReportType] = useState("profit");
  const [chaletId, setChaletId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: chalets } = useQuery({
    queryKey: ["chalets-all"],
    queryFn: async () => (await api.get(`${endpoints.chalets}?page_size=100`)).data.results as Chalet[],
  });

  const selectedChalet = (chalets || []).find((chalet) => String(chalet.id) === chaletId);

  const { data, isLoading } = useQuery({
    queryKey: ["reports", reportType, chaletId, startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams({ type: reportType });
      if (chaletId) params.append("chalet_id", chaletId);
      if (startDate) params.append("start_date", startDate);
      if (endDate) params.append("end_date", endDate);
      const res = await api.get(`${endpoints.reports}?${params}`);
      return res.data.data;
    },
  });

  const handleExport = (format: "excel" | "pdf") => {
    const params = new URLSearchParams({ type: reportType, export: format });
    if (chaletId) params.append("chalet_id", chaletId);
    if (startDate) params.append("start_date", startDate);
    if (endDate) params.append("end_date", endDate);
    window.open(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}${endpoints.reports}?${params}`, "_blank");
  };

  const handlePrint = () => window.print();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">التقارير</h1>
          <p className="text-muted-foreground">تقارير احترافية مع تصدير وطباعة</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => handleExport("excel")}>
            <FileSpreadsheet className="h-4 w-4 ml-2" /> Excel
          </Button>
          <Button variant="outline" onClick={() => handleExport("pdf")}>
            <Download className="h-4 w-4 ml-2" /> PDF
          </Button>
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4 ml-2" /> طباعة
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <Label>نوع التقرير</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REPORT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>الشاليه</Label>
              <Select value={chaletId || "all"} onValueChange={(value) => setChaletId(value === "all" ? "" : value)}>
                <SelectTrigger><SelectValue placeholder="اختر الشاليه" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الشاليهات</SelectItem>
                  {(chalets || []).map((chalet) => (
                    <SelectItem key={chalet.id} value={String(chalet.id)}>{chalet.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div><Label>من تاريخ</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
            <div><Label>إلى تاريخ</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-6">
          {reportType === "profit" && data && (
            <>
              {selectedChalet && (
                <Card>
                  <CardContent className="p-4">
                    <p className="font-semibold">تقرير أرباح منفصل: {selectedChalet.name}</p>
                    <p className="text-sm text-muted-foreground">يمكنك طباعة هذا التقرير لوحده من زر الطباعة بالأعلى.</p>
                  </CardContent>
                </Card>
              )}
              <div className="grid gap-4 md:grid-cols-4">
                <Card><CardContent className="p-6"><p className="text-sm text-muted-foreground">إجمالي الإيرادات</p><p className="text-2xl font-bold text-emerald-600">{formatMoney(data.total_revenue)}</p></CardContent></Card>
                <Card><CardContent className="p-6"><p className="text-sm text-muted-foreground">المصروفات</p><p className="text-2xl font-bold text-red-600">{formatMoney(data.total_expenses)}</p></CardContent></Card>
                <Card><CardContent className="p-6"><p className="text-sm text-muted-foreground">إيجار الملاك</p><p className="text-2xl font-bold text-amber-600">{formatMoney(data.total_owner_costs)}</p></CardContent></Card>
                <Card><CardContent className="p-6"><p className="text-sm text-muted-foreground">صافي الربح</p><p className="text-2xl font-bold text-primary">{formatMoney(data.net_profit)}</p></CardContent></Card>
              </div>
              {!selectedChalet && (
                <Card>
                  <CardHeader><CardTitle>أرباح كل شاليه</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={data.chalets || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="chalet_name" />
                        <YAxis />
                        <Tooltip formatter={(v) => formatMoney(Number(v) || 0)} />
                        <Bar dataKey="net_profit" name="صافي الربح" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                {(data.chalets || []).map((c: { chalet_id: number; chalet_name: string; total_revenue: number; owner_cost: number; total_expenses: number; net_profit: number }) => (
                  <Card key={c.chalet_id}>
                    <CardHeader><CardTitle>{c.chalet_name}</CardTitle></CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-2">
                      <div><p className="text-sm text-muted-foreground">إيجار العملاء</p><p className="font-bold text-emerald-600">{formatMoney(c.total_revenue)}</p></div>
                      <div><p className="text-sm text-muted-foreground">إيجار المالك</p><p className="font-bold text-amber-600">{formatMoney(c.owner_cost)}</p></div>
                      <div><p className="text-sm text-muted-foreground">المصاريف</p><p className="font-bold text-red-600">{formatMoney(c.total_expenses)}</p></div>
                      <div><p className="text-sm text-muted-foreground">صافي الربح</p><p className="font-bold text-primary">{formatMoney(c.net_profit)}</p></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}

          {reportType === "bookings" && data && (
            <Card>
              <CardHeader><CardTitle>تقرير الحجوزات ({formatNumber(data.count)})</CardTitle></CardHeader>
              <CardContent>
                <p className="text-lg font-bold mb-4">إجمالي الإيرادات: {formatMoney(data.total_revenue)}</p>
                <div className="space-y-2">
                  {(data.by_chalet || []).map((group: { chalet_id: number; chalet_name: string; count: number; total_revenue: number; bookings: { id: number; customer_name: string; final_amount: string }[] }) => (
                    <div key={group.chalet_id} className="rounded-lg border p-4">
                      <div className="mb-3 flex justify-between">
                        <h3 className="font-semibold">{group.chalet_name} ({formatNumber(group.count)} حجز)</h3>
                        <span className="font-bold">{formatMoney(group.total_revenue)}</span>
                      </div>
                      {group.bookings.map((b) => (
                        <div key={b.id} className="flex justify-between border-t py-2 text-sm">
                          <span>{b.customer_name}</span>
                          <span>{formatMoney(b.final_amount)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {reportType === "expenses" && data && (
            <Card>
              <CardHeader><CardTitle>تقرير المصروفات</CardTitle></CardHeader>
              <CardContent>
                <p className="text-lg font-bold mb-4">الإجمالي: {formatMoney(data.total)}</p>
                {(data.by_chalet || []).map((group: { chalet_id: number; chalet_name: string; count: number; total: number; expenses: { id: number; expense_type_display: string; amount: string; date: string }[] }) => (
                  <div key={group.chalet_id} className="mb-3 rounded-lg border p-4">
                    <div className="mb-3 flex justify-between">
                      <h3 className="font-semibold">{group.chalet_name} ({formatNumber(group.count)} مصروف)</h3>
                      <span className="font-bold">{formatMoney(group.total)}</span>
                    </div>
                    {group.expenses.map((expense) => (
                      <div key={expense.id} className="flex justify-between border-t py-2 text-sm">
                        <span>{expense.expense_type_display} • {expense.date}</span>
                        <span>{formatMoney(expense.amount)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {reportType === "occupancy" && data && (
            <Card>
              <CardHeader><CardTitle>تقرير الإشغال</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {(data as { chalet_name: string; status: string; booking_count: number; total_booking_days: number }[]).map((item) => (
                    <div key={item.chalet_name} className="flex justify-between border-b py-2">
                      <span>{item.chalet_name} ({item.status})</span>
                      <span>{formatNumber(item.booking_count)} حجز • {formatNumber(item.total_booking_days)} يوم</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
