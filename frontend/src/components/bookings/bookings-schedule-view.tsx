"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns";
import { ar } from "date-fns/locale";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { api, endpoints } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { CalendarEvent, Chalet } from "@/types";

type BookingsScheduleViewProps = {
  onOpenBooking?: (bookingId: number) => void;
};

const weekDays = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const isDayBooked = (day: Date, events: CalendarEvent[]) => {
  return events.some((event) => {
    try {
      const startDate = parseISO(event.start);
      const endDate = parseISO(event.end);
      return isWithinInterval(day, { start: startDate, end: endDate });
    } catch {
      return false;
    }
  });
};

export function BookingsScheduleView({ onOpenBooking }: BookingsScheduleViewProps) {
  const [searchInput, setSearchInput] = useState("");
  const [selectedChalet, setSelectedChalet] = useState<Chalet | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const { data: chalets, isLoading: chaletsLoading } = useQuery({
    queryKey: ["chalets-schedule-list"],
    queryFn: async () => {
      const res = await api.get(`${endpoints.chalets}?page_size=200&ordering=name`);
      return res.data.results as Chalet[];
    },
  });

  const monthStart = format(startOfMonth(currentMonth), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(currentMonth), "yyyy-MM-dd");

  const { data: bookedEvents, isLoading: calendarLoading } = useQuery({
    queryKey: ["chalet-booked-calendar", selectedChalet?.id, monthStart, monthEnd],
    enabled: Boolean(selectedChalet),
    queryFn: async () => {
      const params = new URLSearchParams({
        start: monthStart,
        end: monthEnd,
        chalet_id: String(selectedChalet!.id),
        bookings_only: "true",
      });
      const res = await api.get(`${endpoints.calendar}?${params}`);
      return res.data as CalendarEvent[];
    },
  });

  const filteredChalets = useMemo(() => {
    const list = chalets || [];
    const query = searchInput.trim().toLowerCase();
    if (!query) return list;
    return list.filter((chalet) => (
      chalet.name.toLowerCase().includes(query) ||
      chalet.code.toLowerCase().includes(query) ||
      chalet.city.toLowerCase().includes(query)
    ));
  }, [chalets, searchInput]);

  const days = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const openBookingFromEvent = (event: CalendarEvent) => {
    if (!onOpenBooking || event.type !== "booking") return;
    const bookingId = Number(event.id.replace("booking-", ""));
    if (bookingId) onOpenBooking(bookingId);
  };

  if (!selectedChalet) {
    return (
      <div className="space-y-4">
        <Input
          placeholder="بحث بالشاليه أو الكود أو المدينة..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="max-w-md"
        />

        {chaletsLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredChalets.length ? filteredChalets.map((chalet) => (
              <Card
                key={chalet.id}
                className="cursor-pointer transition-colors hover:border-primary hover:bg-muted/30"
                onClick={() => {
                  setSelectedChalet(chalet);
                  setCurrentMonth(new Date());
                }}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{chalet.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{chalet.city || "بدون مدينة"}</p>
                    </div>
                    <Badge variant="outline">{chalet.code}</Badge>
                  </div>
                  <p className="mt-3 text-xs text-primary">اضغط لعرض التقويم</p>
                </CardContent>
              </Card>
            )) : (
              <p className="col-span-full py-12 text-center text-sm text-muted-foreground">
                لا توجد شاليهات مطابقة للبحث
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  const events = bookedEvents || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setSelectedChalet(null)}>
            <ArrowRight className="ml-1 h-4 w-4" />
            رجوع
          </Button>
          <div>
            <h2 className="text-lg font-bold">{selectedChalet.name}</h2>
            <p className="text-sm text-muted-foreground">الأيام المحجوزة تظهر باللون الأحمر</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center font-semibold">
            {format(currentMonth, "MMMM yyyy", { locale: ar })}
          </span>
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="inline-block h-4 w-4 rounded bg-red-500" />
        <span className="text-sm text-muted-foreground">يوم محجوز</span>
      </div>

      {calendarLoading ? (
        <Skeleton className="h-[520px] w-full" />
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 grid grid-cols-7 gap-1">
              {weekDays.map((day) => (
                <div key={day} className="py-2 text-center text-sm font-medium text-muted-foreground">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: days[0].getDay() }).map((_, index) => (
                <div key={`empty-${index}`} className="min-h-[72px]" />
              ))}

              {days.map((day) => {
                const booked = isDayBooked(day, events);
                const isToday = isSameDay(day, new Date());
                const dayEvents = events.filter((event) => {
                  try {
                    return isWithinInterval(day, {
                      start: parseISO(event.start),
                      end: parseISO(event.end),
                    });
                  } catch {
                    return false;
                  }
                });

                return (
                  <div
                    key={day.toISOString()}
                    className={`min-h-[72px] rounded-lg border p-2 transition-colors ${
                      booked
                        ? "border-red-500 bg-red-500 text-white"
                        : isToday
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background"
                    }`}
                    title={dayEvents.map((event) => event.title).join(" • ")}
                  >
                    <span className={`text-sm font-semibold ${booked ? "text-white" : isToday ? "text-primary" : ""}`}>
                      {format(day, "d")}
                    </span>
                    {booked && dayEvents[0] && onOpenBooking && (
                      <button
                        type="button"
                        className="mt-1 block w-full truncate text-left text-[10px] text-red-50 underline-offset-2 hover:underline"
                        onClick={() => openBookingFromEvent(dayEvents[0])}
                      >
                        {dayEvents[0].title}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
