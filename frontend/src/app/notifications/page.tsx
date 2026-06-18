"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, ExternalLink, MessageCircle, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, endpoints } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { Notification, PaginatedResponse } from "@/types";

const PRIORITY_VARIANT: Record<string, "destructive" | "warning" | "secondary"> = {
  high: "destructive",
  medium: "warning",
  low: "secondary",
};

const getTomorrowDate = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().slice(0, 10);
};

const formatEventDate = (date?: string) => {
  if (!date) return "";
  return date === getTomorrowDate() ? "غدًا" : new Date(date).toLocaleDateString("ar-EG");
};

const getWhatsAppUrl = (phone?: string, message?: string) => {
  const digits = (phone || "").replace(/\D/g, "");
  const text = encodeURIComponent(message || "");
  if (!digits) return text ? `https://wa.me/?text=${text}` : "https://wa.me/";
  const normalized = digits.startsWith("0") ? `20${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}${text ? `?text=${text}` : ""}`;
};

type NotificationFilter = "payment" | "in" | "out";

export default function NotificationsPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<NotificationFilter | null>(null);
  const debouncedSearch = useDebouncedValue(search, 350);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({ page_size: "200" });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const res = await api.get<PaginatedResponse<Notification>>(`${endpoints.notifications}?${params}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => api.post(`${endpoints.notifications}${id}/mark_read/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.post(`${endpoints.notifications}mark_all_read/`),
    onSuccess: () => {
      toast.success("تم تحديد الكل كمقروء");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoints.notifications}${id}/`),
    onSuccess: () => {
      toast.success("تم حذف الإشعار");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const deleteAllMutation = useMutation({
    mutationFn: () => api.post(`${endpoints.notifications}delete_all/`),
    onSuccess: () => {
      toast.success("تم حذف كل الإشعارات");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const confirmDelete = (id: number) => {
    if (window.confirm("هل أنت متأكد من حذف هذا الإشعار؟")) {
      deleteMutation.mutate(id);
    }
  };

  const confirmDeleteAll = () => {
    if (window.confirm("هل أنت متأكد من حذف كل الإشعارات؟")) {
      deleteAllMutation.mutate();
    }
  };

  const generateMutation = useMutation({
    mutationFn: () => api.post(`${endpoints.notifications}generate/`),
    onSuccess: () => {
      toast.success("تم توليد الإشعارات");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const toggleFilter = (filter: NotificationFilter) => {
    setActiveFilter((current) => (current === filter ? null : filter));
  };

  const filterButtons = (
    <div className="mb-4 flex flex-wrap gap-2">
      <Button
        type="button"
        variant={activeFilter === "payment" ? "default" : "outline"}
        onClick={() => toggleFilter("payment")}
      >
        الدفعات
      </Button>
      <Button
        type="button"
        variant={activeFilter === "in" ? "default" : "outline"}
        onClick={() => toggleFilter("in")}
      >
        الداخل
      </Button>
      <Button
        type="button"
        variant={activeFilter === "out" ? "default" : "outline"}
        onClick={() => toggleFilter("out")}
      >
        الخارج
      </Button>
    </div>
  );

  if (isLoading && !data) {
    return (
      <div>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">الإشعارات</h1>
            <p className="text-muted-foreground">تنبيهات النظام والدفعات والحجوزات</p>
          </div>
        </div>
        <Input
          placeholder="بحث بالعميل أو الشاليه أو نص الإشعار..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-4 max-w-md"
        />
        {filterButtons}
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const notifications = data?.results || [];
  const incomingNotifications = notifications.filter((n) => n.notification_type === "upcoming_booking");
  const outgoingNotifications = notifications.filter((n) => n.notification_type === "checkout_reminder");
  const paymentNotifications = notifications.filter((n) => (
    n.notification_type === "customer_payment_due" ||
    n.notification_type === "owner_payment_due" ||
    n.notification_type === "payment_remaining"
  ));

  const openBooking = (bookingId?: number | null) => {
    if (!bookingId) {
      toast.error("لا يوجد حجز مرتبط بهذا الإشعار");
      return;
    }
    router.push(`/bookings?open=${bookingId}`);
  };

  const showPayments = !activeFilter || activeFilter === "payment";
  const showIncoming = !activeFilter || activeFilter === "in";
  const showOutgoing = !activeFilter || activeFilter === "out";
  const hasVisibleNotifications = (
    (showPayments && paymentNotifications.length > 0) ||
    (showIncoming && incomingNotifications.length > 0) ||
    (showOutgoing && outgoingNotifications.length > 0)
  );

  const renderNotification = (n: Notification, direction: "in" | "out" | "payment") => {
    const eventDate = direction === "in" ? n.booking_check_in : direction === "out" ? n.booking_check_out : undefined;
    const isTomorrow = eventDate === getTomorrowDate();
    const whatsappUrl = getWhatsAppUrl(n.booking_customer_phone, n.message);
    const canOpenBooking = Boolean(n.related_booking) && direction !== "payment";

    return (
      <Card
        key={n.id}
        className={`${isTomorrow ? "border-red-500 bg-red-50" : ""} ${canOpenBooking ? "cursor-pointer transition-colors hover:bg-muted/40" : ""}`}
        onClick={() => {
          if (canOpenBooking) openBooking(n.related_booking);
        }}
      >
        <CardContent className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start sm:gap-4 sm:p-4">
          <div className={`rounded-full p-2 ${isTomorrow ? "bg-red-100" : n.is_read ? "bg-muted" : "bg-primary/10"}`}>
            <Bell className={`h-5 w-5 ${isTomorrow ? "text-red-600" : n.is_read ? "text-muted-foreground" : "text-primary"}`} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="break-words font-semibold">{n.booking_customer_name || n.title}</p>
              <Badge variant={isTomorrow ? "destructive" : PRIORITY_VARIANT[n.priority]}>{formatEventDate(eventDate) || n.notification_type_display}</Badge>
              {n.chalet_name && <Badge variant="secondary">{n.chalet_name}</Badge>}
            {!n.is_read ? <Badge>جديد</Badge> : <Badge variant="secondary">مقروء</Badge>}
            </div>
            <p className="mt-1 break-words text-sm text-muted-foreground">{n.message}</p>
            <p className="text-xs text-muted-foreground mt-2">
              {new Date(n.created_at).toLocaleString("ar-EG")}
            </p>
            {canOpenBooking && (
              <p className="mt-2 text-xs text-primary">اضغط لفتح الحجز</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col" onClick={(e) => e.stopPropagation()}>
            {canOpenBooking && (
              <Button variant="default" size="sm" onClick={() => openBooking(n.related_booking)}>
                <ExternalLink className="ml-1 h-4 w-4" /> فتح الحجز
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="ml-1 h-4 w-4" /> واتساب
              </a>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => markReadMutation.mutate(n.id)} disabled={n.is_read || markReadMutation.isPending}>
              {n.is_read ? "مقروء" : "تعليم كمقروء"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => confirmDelete(n.id)} disabled={deleteMutation.isPending}>
              <Trash2 className="ml-1 h-4 w-4 text-destructive" /> حذف
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">الإشعارات</h1>
          <p className="text-muted-foreground">تنبيهات النظام والدفعات والحجوزات</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Button variant="outline" onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
            <RefreshCw className="h-4 w-4 ml-2" /> توليد
          </Button>
          <Button variant="outline" onClick={() => markAllMutation.mutate()}>
            <CheckCheck className="h-4 w-4 ml-2" /> قراءة الكل
          </Button>
          <Button variant="destructive" onClick={confirmDeleteAll} disabled={deleteAllMutation.isPending}>
            <Trash2 className="h-4 w-4 ml-2" /> حذف الكل
          </Button>
        </div>
      </div>

      <Input
        placeholder="بحث بالعميل أو الشاليه أو نص الإشعار..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 max-w-md"
      />

      {filterButtons}

      {!hasVisibleNotifications ? (
        <EmptyState
          title={activeFilter ? "لا توجد إشعارات في هذا القسم" : "لا توجد إشعارات"}
          description={activeFilter ? "جرّب فلتر آخر أو امسح الفلتر" : "اضغط توليد لإنشاء إشعارات من البيانات الحالية"}
          icon={Bell}
          actionLabel="توليد الإشعارات"
          onAction={() => generateMutation.mutate()}
        />
      ) : (
        <div className={`grid gap-4 ${activeFilter ? "grid-cols-1" : "lg:grid-cols-3"}`}>
          {showPayments && (
          <section>
            <h2 className="mb-3 text-lg font-bold">الدفعات</h2>
            <div className="space-y-3">
              {paymentNotifications.length ? paymentNotifications.map((n) => renderNotification(n, "payment")) : (
                <p className="rounded-lg border p-4 text-center text-sm text-muted-foreground">لا توجد دفعات قريبة</p>
              )}
            </div>
          </section>
          )}
          {showIncoming && (
          <section>
            <h2 className="mb-3 text-lg font-bold">الداخل</h2>
            <div className="space-y-3">
              {incomingNotifications.length ? incomingNotifications.map((n) => renderNotification(n, "in")) : (
                <p className="rounded-lg border p-4 text-center text-sm text-muted-foreground">لا يوجد دخول قريب</p>
              )}
            </div>
          </section>
          )}
          {showOutgoing && (
          <section>
            <h2 className="mb-3 text-lg font-bold">الخارج</h2>
            <div className="space-y-3">
              {outgoingNotifications.length ? outgoingNotifications.map((n) => renderNotification(n, "out")) : (
                <p className="rounded-lg border p-4 text-center text-sm text-muted-foreground">لا يوجد خروج قريب</p>
              )}
            </div>
          </section>
          )}
        </div>
      )}
    </div>
  );
}
