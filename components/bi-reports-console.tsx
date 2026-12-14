"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  Download,
  Info,
  Layers,
  Percent,
  Sparkles,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ACTIVE_RESERVATION_STATUSES,
  RESERVATION_STATUSES,
  REVENUE_RESERVATION_STATUSES,
  addDaysISO,
  currency,
  formatDate,
  formatMonth,
  getStatusMeta,
  nightsBetween,
  type ReservationStatus,
} from "@/lib/resort";

export type BiRoomType = {
  id: string;
  name: string;
  slug: string;
  quantity: number;
  base_price: number;
  is_active: boolean;
};

export type BiFactRow = {
  id: string;
  reservation_code: string;
  status: ReservationStatus;
  payment_status: string;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_amount: number;
  room_type_id: string;
  room_type_name: string;
  customer_name: string;
};

type PeriodPreset =
  | "all"
  | "this_month"
  | "last_3_months"
  | "last_6_months"
  | "last_12_months"
  | "year_2026"
  | "year_2025"
  | "year_2024"
  | "custom";

type RollupHorizon = 6 | 12 | 36;
type PivotMeasure = "bookings" | "nights" | "revenue";

function monthKeyFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

function lastMonths(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - (count - 1 - index),
      1,
    );
    return monthKeyFromDate(date);
  });
}

function overlapNights(
  checkIn: string,
  checkOut: string,
  rangeStart: string,
  rangeEndExclusive: string,
) {
  const start = checkIn > rangeStart ? checkIn : rangeStart;
  const end = checkOut < rangeEndExclusive ? checkOut : rangeEndExclusive;
  return start < end ? nightsBetween(start, end) : 0;
}

function escapeCsvCell(value: string | number) {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function BiReportsConsole({
  rooms,
  facts,
}: {
  rooms: BiRoomType[];
  facts: BiFactRow[];
}) {
  const [period, setPeriod] = useState<PeriodPreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [rollupHorizon, setRollupHorizon] = useState<RollupHorizon>(12);
  const [pivotMeasure, setPivotMeasure] = useState<PivotMeasure>("revenue");
  const [showBiGuide, setShowBiGuide] = useState(false);

  const now = new Date();
  const thisMonth = monthKeyFromDate(now);
  const thisMonthStart = `${thisMonth}-01`;
  const thisMonthEndExclusive = addDaysISO(
    thisMonthStart,
    daysInMonth(thisMonth),
  );

  const rangeBounds = useMemo(() => {
    if (period === "this_month") {
      return { start: thisMonthStart, endExclusive: thisMonthEndExclusive };
    }
    if (period === "last_3_months") {
      const months = lastMonths(3);
      return { start: `${months[0]}-01`, endExclusive: thisMonthEndExclusive };
    }
    if (period === "last_6_months") {
      const months = lastMonths(6);
      return { start: `${months[0]}-01`, endExclusive: thisMonthEndExclusive };
    }
    if (period === "last_12_months") {
      const months = lastMonths(12);
      return { start: `${months[0]}-01`, endExclusive: thisMonthEndExclusive };
    }
    if (period === "year_2026") {
      return { start: "2026-01-01", endExclusive: "2027-01-01" };
    }
    if (period === "year_2025") {
      return { start: "2025-01-01", endExclusive: "2026-01-01" };
    }
    if (period === "year_2024") {
      return { start: "2024-01-01", endExclusive: "2025-01-01" };
    }
    if (period === "custom" && customFrom && customTo && customTo >= customFrom) {
      return { start: customFrom, endExclusive: addDaysISO(customTo, 1) };
    }
    return null;
  }, [period, customFrom, customTo, thisMonthStart, thisMonthEndExclusive]);

  // OLAP Slice & Dice
  const slicedFacts = useMemo(() => {
    return facts.filter((row) => {
      if (roomFilter !== "all" && row.room_type_id !== roomFilter) {
        return false;
      }
      if (statusFilter === "revenue") {
        if (!REVENUE_RESERVATION_STATUSES.includes(row.status)) return false;
      } else if (statusFilter !== "all" && row.status !== statusFilter) {
        return false;
      }
      if (rangeBounds) {
        if (
          row.check_in < rangeBounds.start ||
          row.check_in >= rangeBounds.endExclusive
        ) {
          return false;
        }
      }
      return true;
    });
  }, [facts, roomFilter, statusFilter, rangeBounds]);

  // Inventory & Occupancy scope
  const scopedRooms = useMemo(
    () =>
      rooms.filter((room) =>
        roomFilter === "all" ? room.is_active : room.id === roomFilter,
      ),
    [rooms, roomFilter],
  );
  const totalUnits = scopedRooms.reduce(
    (sum, room) => sum + Number(room.quantity),
    0,
  );

  const occWindow = useMemo(
    () =>
      rangeBounds ?? {
        start: thisMonthStart,
        endExclusive: thisMonthEndExclusive,
      },
    [rangeBounds, thisMonthStart, thisMonthEndExclusive],
  );
  const occDays = Math.max(
    nightsBetween(occWindow.start, occWindow.endExclusive),
    1,
  );
  const roomNightsAvailable = totalUnits * occDays;

  const metrics = useMemo(() => {
    const revenueRows = slicedFacts.filter((row) =>
      REVENUE_RESERVATION_STATUSES.includes(row.status),
    );
    const pendingRows = slicedFacts.filter((row) => row.status === "pending");
    const cancelledRows = slicedFacts.filter(
      (row) => row.status === "cancelled",
    );

    const revenue = revenueRows.reduce(
      (sum, row) => sum + Number(row.total_amount),
      0,
    );
    const pendingRevenue = pendingRows.reduce(
      (sum, row) => sum + Number(row.total_amount),
      0,
    );
    const nightsSold = revenueRows.reduce(
      (sum, row) => sum + nightsBetween(row.check_in, row.check_out),
      0,
    );
    const adr = nightsSold > 0 ? revenue / nightsSold : 0;

    const occupiedNightsInWindow = slicedFacts
      .filter((row) => ACTIVE_RESERVATION_STATUSES.includes(row.status))
      .reduce(
        (sum, row) =>
          sum +
          overlapNights(
            row.check_in,
            row.check_out,
            occWindow.start,
            occWindow.endExclusive,
          ),
        0,
      );

    const occupancyPct =
      roomNightsAvailable > 0
        ? Math.min((occupiedNightsInWindow / roomNightsAvailable) * 100, 100)
        : 0;

    const windowRevenue = revenueRows.reduce((sum, row) => {
      const stayNights = Math.max(nightsBetween(row.check_in, row.check_out), 1);
      const nightsInWindow = overlapNights(
        row.check_in,
        row.check_out,
        occWindow.start,
        occWindow.endExclusive,
      );
      return sum + (Number(row.total_amount) * nightsInWindow) / stayNights;
    }, 0);

    const revPar =
      roomNightsAvailable > 0 ? windowRevenue / roomNightsAvailable : 0;

    const cancellationRate =
      slicedFacts.length > 0
        ? (cancelledRows.length / slicedFacts.length) * 100
        : 0;

    const statusCounts = RESERVATION_STATUSES.map((status) => ({
      status,
      count: slicedFacts.filter((row) => row.status === status).length,
    }));

    const roomStats = rooms.map((room) => {
      const roomRows = slicedFacts.filter((r) => r.room_type_id === room.id);
      const revRows = roomRows.filter((r) =>
        REVENUE_RESERVATION_STATUSES.includes(r.status),
      );
      const roomRevenue = revRows.reduce(
        (sum, r) => sum + Number(r.total_amount),
        0,
      );
      const roomNights = revRows.reduce(
        (sum, r) => sum + nightsBetween(r.check_in, r.check_out),
        0,
      );
      return {
        id: room.id,
        name: room.name,
        bookings: roomRows.length,
        recognizedBookings: revRows.length,
        nights: roomNights,
        revenue: roomRevenue,
        adr: roomNights > 0 ? roomRevenue / roomNights : 0,
      };
    });

    const sortedRoomStats = [...roomStats].sort(
      (a, b) => b.revenue - a.revenue || b.bookings - a.bookings,
    );
    const topRoom =
      sortedRoomStats.find((r) => r.bookings > 0 || r.revenue > 0) ?? null;

    return {
      revenue,
      pendingRevenue,
      pendingCount: pendingRows.length,
      nightsSold,
      adr,
      occupancyPct,
      revPar,
      cancellationRate,
      cancelledCount: cancelledRows.length,
      statusCounts,
      roomStats: sortedRoomStats,
      topRoom,
    };
  }, [slicedFacts, rooms, occWindow, roomNightsAvailable]);

  // Non-date filtered dataset for Roll-up & YoY comparisons
  const dimensionFilteredFacts = useMemo(() => {
    return facts.filter((row) => {
      if (roomFilter !== "all" && row.room_type_id !== roomFilter) return false;
      if (statusFilter === "revenue") {
        if (!REVENUE_RESERVATION_STATUSES.includes(row.status)) return false;
      } else if (statusFilter !== "all" && row.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [facts, roomFilter, statusFilter]);

  // Year-over-Year (YoY) Roll-up
  const yearlyRollup = useMemo(() => {
    const byYear = new Map<string, BiFactRow[]>();
    for (const row of dimensionFilteredFacts) {
      const year = row.check_in.slice(0, 4);
      const list = byYear.get(year) ?? [];
      list.push(row);
      byYear.set(year, list);
    }

    const years = Array.from(byYear.keys()).sort();
    return years.map((year, idx) => {
      const yearRows = byYear.get(year) ?? [];
      const revRows = yearRows.filter((r) =>
        REVENUE_RESERVATION_STATUSES.includes(r.status),
      );
      const cancelled = yearRows.filter((r) => r.status === "cancelled").length;
      const revenue = revRows.reduce((s, r) => s + Number(r.total_amount), 0);
      const nights = revRows.reduce(
        (s, r) => s + nightsBetween(r.check_in, r.check_out),
        0,
      );
      const adr = nights > 0 ? revenue / nights : 0;

      let yoyGrowthPct: number | null = null;
      if (idx > 0) {
        const prevRows = byYear.get(years[idx - 1]) ?? [];
        const prevRev = prevRows
          .filter((r) => REVENUE_RESERVATION_STATUSES.includes(r.status))
          .reduce((s, r) => s + Number(r.total_amount), 0);
        if (prevRev > 0) {
          yoyGrowthPct = ((revenue - prevRev) / prevRev) * 100;
        }
      }

      return {
        year,
        bookings: yearRows.length,
        nights,
        revenue,
        adr,
        cancellationRate:
          yearRows.length > 0 ? (cancelled / yearRows.length) * 100 : 0,
        yoyGrowthPct,
      };
    });
  }, [dimensionFilteredFacts]);

  // Monthly Roll-up (6, 12, or 36 months)
  const monthlyRollup = useMemo(() => {
    const months = lastMonths(rollupHorizon);
    return months.map((key) => {
      const monthRows = dimensionFilteredFacts.filter((row) =>
        row.check_in.startsWith(key),
      );
      const revRows = monthRows.filter((row) =>
        REVENUE_RESERVATION_STATUSES.includes(row.status),
      );
      const revenue = revRows.reduce(
        (sum, row) => sum + Number(row.total_amount),
        0,
      );
      const nights = monthRows
        .filter((row) =>
          [...ACTIVE_RESERVATION_STATUSES, "completed"].includes(row.status),
        )
        .reduce((sum, row) => sum + nightsBetween(row.check_in, row.check_out), 0);
      return {
        key,
        bookings: monthRows.length,
        nights,
        revenue,
      };
    });
  }, [dimensionFilteredFacts, rollupHorizon]);

  const maxMonthlyRevenue = Math.max(
    ...monthlyRollup.map((m) => m.revenue),
    1,
  );
  const maxRoomRevenue = Math.max(
    ...metrics.roomStats.map((r) => r.revenue),
    1,
  );

  // OLAP Pivot Table: Room Type x Status
  const pivotRows = useMemo(() => {
    return rooms.map((room) => {
      const cells = RESERVATION_STATUSES.map((status) => {
        const matching = slicedFacts.filter(
          (row) => row.room_type_id === room.id && row.status === status,
        );
        if (pivotMeasure === "bookings") return matching.length;
        if (pivotMeasure === "nights") {
          return matching.reduce(
            (sum, r) => sum + nightsBetween(r.check_in, r.check_out),
            0,
          );
        }
        return matching.reduce((sum, r) => sum + Number(r.total_amount), 0);
      });
      const rowTotal = cells.reduce((sum, v) => sum + v, 0);
      return { room, cells, rowTotal };
    });
  }, [rooms, slicedFacts, pivotMeasure]);

  const pivotTotals = RESERVATION_STATUSES.map((_, colIdx) =>
    pivotRows.reduce((sum, row) => sum + row.cells[colIdx], 0),
  );
  const pivotGrandTotal = pivotTotals.reduce((sum, v) => sum + v, 0);

  function formatPivotValue(value: number) {
    if (pivotMeasure === "revenue") return currency.format(value);
    return value.toString();
  }

  function handleExportCsv() {
    const header = [
      "Reservation Code",
      "Room Type",
      "Guest Name",
      "Check-In",
      "Check-Out",
      "Nights",
      "Guests",
      "Status",
      "Payment Status",
      "Total Amount (PHP)",
    ];
    const lines = [
      header.join(","),
      ...slicedFacts.map((row) =>
        [
          row.reservation_code,
          row.room_type_name,
          row.customer_name,
          row.check_in,
          row.check_out,
          nightsBetween(row.check_in, row.check_out),
          row.guest_count,
          row.status,
          row.payment_status,
          Number(row.total_amount).toFixed(2),
        ]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `knt-resort-bi-report-${thisMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const hasActiveFilter =
    period !== "all" || roomFilter !== "all" || statusFilter !== "all";

  const kpis = [
    {
      label: "Recognized revenue",
      value: currency.format(metrics.revenue),
      sub:
        metrics.pendingRevenue > 0
          ? `+${currency.format(metrics.pendingRevenue)} pending`
          : "Confirmed & stayed",
      icon: CircleDollarSign,
    },
    {
      label: "Average daily rate (ADR)",
      value: metrics.adr > 0 ? currency.format(metrics.adr) : "—",
      sub: `${metrics.nightsSold.toLocaleString()} room-nights sold`,
      icon: TrendingUp,
    },
    {
      label:
        period === "all" ? "Occupancy (this month)" : "Occupancy (selected)",
      value: `${metrics.occupancyPct.toFixed(1)}%`,
      sub: `RevPAR: ${metrics.revPar > 0 ? currency.format(metrics.revPar) : "—"}`,
      icon: BedDouble,
    },
    {
      label: "Cancellation rate",
      value: `${metrics.cancellationRate.toFixed(1)}%`,
      sub: `${metrics.cancelledCount} of ${slicedFacts.length.toLocaleString()} bookings`,
      icon: Percent,
    },
  ];

  const topShare =
    metrics.topRoom && metrics.revenue > 0
      ? Math.round((metrics.topRoom.revenue / metrics.revenue) * 100)
      : 0;

  return (
    <div className="flex w-full flex-col gap-6">
      {/* OLAP Slice & Dice Control Bar */}
      <Card className="border-border/60">
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Layers className="h-4 w-4 text-primary" />
              <span>Slice &amp; dice filters (OLAP dimensions)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilter ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPeriod("all");
                    setCustomFrom("");
                    setCustomTo("");
                    setRoomFilter("all");
                    setStatusFilter("all");
                  }}
                >
                  Reset filters
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportCsv}
                disabled={slicedFacts.length === 0}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export CSV ({slicedFacts.length.toLocaleString()})
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <label className="grid gap-1 text-xs text-muted-foreground">
              Time period (check-in)
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as PeriodPreset)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              >
                <option value="all">All time (3-year history)</option>
                <option value="this_month">
                  This month ({formatMonth(thisMonth)})
                </option>
                <option value="last_3_months">Last 3 months</option>
                <option value="last_6_months">Last 6 months</option>
                <option value="last_12_months">Last 12 months</option>
                <option value="year_2026">Year 2026</option>
                <option value="year_2025">Year 2025</option>
                <option value="year_2024">Year 2024</option>
                <option value="custom">Custom date range</option>
              </select>
            </label>

            <label className="grid gap-1 text-xs text-muted-foreground">
              Room type dimension
              <select
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              >
                <option value="all">All room types ({rooms.length})</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs text-muted-foreground">
              Status dimension
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              >
                <option value="all">All statuses</option>
                <option value="revenue">Revenue-recognized only</option>
                {RESERVATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {getStatusMeta(status).label}
                  </option>
                ))}
              </select>
            </label>

            {period === "custom" ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-xs text-muted-foreground">
                  From
                  <Input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-9"
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  To
                  <Input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-9"
                  />
                </label>
              </div>
            ) : (
              <div className="flex items-end">
                <p className="text-xs text-muted-foreground">
                  Showing{" "}
                  <strong className="text-foreground">
                    {slicedFacts.length.toLocaleString()}
                  </strong>{" "}
                  of {facts.length.toLocaleString()} reservation facts across{" "}
                  <strong className="text-foreground">{totalUnits}</strong> active
                  unit{totalUnits === 1 ? "" : "s"}.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Executive KPI Scorecards */}
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, sub, icon: Icon }) => (
          <Card key={label} className="border-border/60">
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Storytelling with Data */}
      <Card className="border-border/60 bg-secondary/40">
        <CardContent className="flex items-start gap-3 p-5 text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-medium">Executive summary</p>
            <p className="text-muted-foreground">
              {slicedFacts.length === 0 ? (
                "No reservations match the current filter slice yet."
              ) : (
                <>
                  {metrics.topRoom ? (
                    <>
                      <strong>{metrics.topRoom.name}</strong> leads this slice
                      with{" "}
                      <strong>{currency.format(metrics.topRoom.revenue)}</strong>{" "}
                      ({topShare}% of recognized revenue across{" "}
                      {metrics.topRoom.bookings.toLocaleString()} booking
                      {metrics.topRoom.bookings === 1 ? "" : "s"}).{" "}
                    </>
                  ) : null}
                  {metrics.pendingCount > 0 ? (
                    <>
                      There {metrics.pendingCount === 1 ? "is" : "are"}{" "}
                      <strong>
                        {metrics.pendingCount} pending request
                        {metrics.pendingCount === 1 ? "" : "s"}
                      </strong>{" "}
                      worth{" "}
                      <strong>{currency.format(metrics.pendingRevenue)}</strong>{" "}
                      awaiting front-desk confirmation.{" "}
                    </>
                  ) : (
                    "No pending requests are waiting in the queue. "
                  )}
                  Slice cancellation rate is{" "}
                  <strong>{metrics.cancellationRate.toFixed(1)}%</strong>.
                </>
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Year-over-Year (YoY) Performance */}
      {yearlyRollup.length > 0 ? (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">
              Year-over-year performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Year</th>
                    <th className="py-2 pr-4 font-medium">Bookings</th>
                    <th className="py-2 pr-4 font-medium">Room nights sold</th>
                    <th className="py-2 pr-4 font-medium">ADR</th>
                    <th className="py-2 pr-4 font-medium">Cancel rate</th>
                    <th className="py-2 pr-4 font-medium">Recognized revenue</th>
                    <th className="py-2 font-medium">YoY growth</th>
                  </tr>
                </thead>
                <tbody>
                  {yearlyRollup.map((row) => (
                    <tr
                      key={row.year}
                      className="border-b border-border/40 last:border-0"
                    >
                      <td className="py-2.5 pr-4 font-semibold">{row.year}</td>
                      <td className="py-2.5 pr-4">
                        {row.bookings.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">
                        {row.nights.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">
                        {row.adr > 0 ? currency.format(row.adr) : "—"}
                      </td>
                      <td className="py-2.5 pr-4">
                        {row.cancellationRate.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pr-4 font-medium">
                        {currency.format(row.revenue)}
                      </td>
                      <td className="py-2.5">
                        {row.yoyGrowthPct === null ? (
                          <span className="text-muted-foreground">Baseline</span>
                        ) : (
                          <span
                            className={
                              row.yoyGrowthPct >= 0
                                ? "font-medium text-emerald-700 dark:text-emerald-300"
                                : "font-medium text-rose-700 dark:text-rose-300"
                            }
                          >
                            {row.yoyGrowthPct >= 0 ? "+" : ""}
                            {row.yoyGrowthPct.toFixed(1)}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Revenue by Room Type + Status Breakdown */}
      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">
              Revenue &amp; ADR by room type
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {metrics.roomStats.every(
              (r) => r.revenue === 0 && r.bookings === 0,
            ) ? (
              <p className="text-sm text-muted-foreground">
                No room-type bookings in this slice yet.
              </p>
            ) : (
              metrics.roomStats.map((room) => (
                <div key={room.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-medium">{room.name}</span>{" "}
                      <span className="text-xs text-muted-foreground">
                        ({room.bookings.toLocaleString()} booking
                        {room.bookings === 1 ? "" : "s"}
                        {room.adr > 0
                          ? ` · ADR ${currency.format(room.adr)}`
                          : ""}
                        )
                      </span>
                    </div>
                    <span className="font-medium">
                      {currency.format(room.revenue)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-secondary">
                    <div
                      className="h-2.5 rounded-full bg-primary transition-all"
                      style={{
                        width: `${
                          room.revenue > 0
                            ? Math.max((room.revenue / maxRoomRevenue) * 100, 4)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-xl">
              Status distribution (drill-down)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {metrics.statusCounts.map(({ status, count }) => {
              const meta = getStatusMeta(status);
              const pct =
                slicedFacts.length > 0
                  ? Math.round((count / slicedFacts.length) * 100)
                  : 0;
              return (
                <Link
                  key={status}
                  href={`/protected/reservations?status=${status}`}
                  className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm transition hover:bg-secondary/80"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-medium ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {pct}%
                    </span>
                  </div>
                  <span className="font-medium">{count.toLocaleString()}</span>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Multi-Period Monthly Roll-up */}
      <Card className="border-border/60">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-xl">
              {rollupHorizon}-month roll-up
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Monthly trend of bookings, nights, and recognized revenue.
            </p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {([6, 12, 36] as const).map((months) => (
              <Button
                key={months}
                type="button"
                size="sm"
                variant={rollupHorizon === months ? "default" : "outline"}
                onClick={() => setRollupHorizon(months)}
              >
                {months} mo
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="overflow-x-auto pb-2">
            <div
              className="grid items-end gap-1.5 pt-2"
              style={{
                gridTemplateColumns: `repeat(${monthlyRollup.length}, minmax(${
                  rollupHorizon === 36 ? "22px" : "44px"
                }, 1fr))`,
              }}
            >
              {monthlyRollup.map((month) => {
                const heightPct =
                  month.revenue > 0
                    ? Math.max((month.revenue / maxMonthlyRevenue) * 100, 8)
                    : 4;
                return (
                  <div
                    key={month.key}
                    className="flex flex-col items-center gap-1.5"
                    title={`${formatMonth(month.key)}: ${month.bookings} bookings, ${currency.format(month.revenue)}`}
                  >
                    {rollupHorizon <= 12 ? (
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {month.revenue > 0
                          ? `₱${Math.round(month.revenue / 1000)}k`
                          : "₱0"}
                      </span>
                    ) : null}
                    <div className="flex h-28 w-full items-end rounded-md bg-secondary/70 p-0.5">
                      <div
                        className="w-full rounded-sm bg-primary/85 transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {rollupHorizon === 36
                        ? month.key.slice(2)
                        : formatMonth(month.key)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Month</th>
                  <th className="py-2 pr-4 font-medium">Bookings</th>
                  <th className="py-2 pr-4 font-medium">Room nights</th>
                  <th className="py-2 font-medium">Recognized revenue</th>
                </tr>
              </thead>
              <tbody>
                {[...monthlyRollup].reverse().map((month) => (
                  <tr
                    key={month.key}
                    className="border-b border-border/40 last:border-0"
                  >
                    <td className="py-2 pr-4">{formatMonth(month.key)}</td>
                    <td className="py-2 pr-4">{month.bookings}</td>
                    <td className="py-2 pr-4">{month.nights}</td>
                    <td className="py-2">{currency.format(month.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* OLAP Pivot Analysis: Room Type x Status */}
      <Card className="border-border/60">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-xl">
              Pivot analysis (Room type × Status)
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Cross-tabulate room categories against reservation statuses.
            </p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {(
              [
                { key: "revenue", label: "Revenue" },
                { key: "bookings", label: "Bookings" },
                { key: "nights", label: "Nights" },
              ] as const
            ).map((item) => (
              <Button
                key={item.key}
                type="button"
                size="sm"
                variant={pivotMeasure === item.key ? "default" : "outline"}
                onClick={() => setPivotMeasure(item.key)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Room type</th>
                  {RESERVATION_STATUSES.map((status) => (
                    <th key={status} className="py-2 pr-4 font-medium">
                      {getStatusMeta(status).label}
                    </th>
                  ))}
                  <th className="py-2 font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {pivotRows.map(({ room, cells, rowTotal }) => (
                  <tr
                    key={room.id}
                    className="border-b border-border/40 last:border-0"
                  >
                    <td className="py-2 pr-4 font-medium">{room.name}</td>
                    {cells.map((val, idx) => (
                      <td
                        key={RESERVATION_STATUSES[idx]}
                        className="py-2 pr-4 text-muted-foreground"
                      >
                        {formatPivotValue(val)}
                      </td>
                    ))}
                    <td className="py-2 font-semibold">
                      {formatPivotValue(rowTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <td className="py-2.5 pr-4">All room types</td>
                  {pivotTotals.map((total, idx) => (
                    <td key={RESERVATION_STATUSES[idx]} className="py-2.5 pr-4">
                      {formatPivotValue(total)}
                    </td>
                  ))}
                  <td className="py-2.5">{formatPivotValue(pivotGrandTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Drill-down Fact Table */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-xl">
            Fact drill-down ({Math.min(slicedFacts.length, 25)} of{" "}
            {slicedFacts.length.toLocaleString()} matching records)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {slicedFacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No reservation facts match this filter slice.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Code</th>
                    <th className="py-2 pr-4 font-medium">Room type</th>
                    <th className="py-2 pr-4 font-medium">Guest</th>
                    <th className="py-2 pr-4 font-medium">Check-in</th>
                    <th className="py-2 pr-4 font-medium">Nights</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {slicedFacts.slice(0, 25).map((row) => {
                    const meta = getStatusMeta(row.status);
                    return (
                      <tr
                        key={row.id}
                        className="border-b border-border/40 last:border-0"
                      >
                        <td className="py-2 pr-4 font-mono text-xs">
                          <Link
                            href={`/protected/reservations?q=${encodeURIComponent(row.reservation_code)}`}
                            className="underline underline-offset-4 hover:text-primary"
                          >
                            {row.reservation_code}
                          </Link>
                        </td>
                        <td className="py-2 pr-4">{row.room_type_name}</td>
                        <td className="py-2 pr-4">{row.customer_name}</td>
                        <td className="py-2 pr-4">{formatDate(row.check_in)}</td>
                        <td className="py-2 pr-4">
                          {nightsBetween(row.check_in, row.check_out)}
                        </td>
                        <td className="py-2 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-2 font-medium">
                          {currency.format(Number(row.total_amount))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* BI Architecture, Star Schema & Scope Governance */}
      <Card className="border-border/60">
        <CardContent className="p-5">
          <button
            type="button"
            onClick={() => setShowBiGuide((prev) => !prev)}
            className="flex w-full items-center justify-between text-left text-sm font-medium"
          >
            <span className="flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" />
              Single-system BI architecture, star schema &amp; governance notes
            </span>
            {showBiGuide ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {showBiGuide ? (
            <div className="mt-4 grid gap-4 border-t border-border/60 pt-4 text-xs leading-5 text-muted-foreground md:grid-cols-3">
              <div className="space-y-1.5">
                <p className="font-semibold text-foreground">
                  Operational BI &amp; Star Schema (Topics 1–3)
                </p>
                <p>
                  Because KnT Resort runs on one unified Supabase Postgres
                  database, reporting reads directly from operational tables via{" "}
                  <code className="text-foreground">bi_reservation_facts</code>{" "}
                  (Fact: bookings, nights, revenue, ADR; Dimensions: room type,
                  check-in calendar, status, customer).
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-foreground">
                  Why ETL &amp; Data Mining Are Excluded (Topics 4 &amp; 7)
                </p>
                <p>
                  There are no separate external databases requiring an ETL
                  extract/transform/load pipeline. Data quality is enforced at
                  entry via form validation, enums, and SQL check constraints.
                  ML clustering/prediction and OLAP cube servers are deferred.
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-foreground">
                  Governance &amp; Security (Topic 8)
                </p>
                <p>
                  Row-Level Security isolates customer records, triggers block
                  privilege escalation, views enforce{" "}
                  <code className="text-foreground">security_invoker = true</code>
                  , and <code className="text-foreground">reservation_activity</code>{" "}
                  audits every booking lifecycle change.
                </p>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
