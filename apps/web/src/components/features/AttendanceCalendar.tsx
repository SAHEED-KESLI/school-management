import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/types";

interface AttendanceLogItem {
  date: string;
  status: AttendanceStatus;
  note?: string;
}

const dayStatusClasses: Record<AttendanceStatus, string> = {
  Present: "bg-emerald text-white",
  Absent: "bg-destructive text-white",
  Late: "bg-amber text-[#451a03]",
  Excused: "bg-slate-400 text-white",
};

const dayStatusSoft: Record<AttendanceStatus, string> = {
  Present: "bg-emerald-soft text-[#065f46]",
  Absent: "bg-danger-soft text-destructive",
  Late: "bg-amber-soft text-warning-foreground",
  Excused: "bg-slate-100 text-slate-600",
};

/**
 * Month calendar for attendance. Defaults to December 2026 to match the
 * Stitch reference data set.
 */
export function AttendanceCalendar({
  year = 2026,
  monthIndex = 11,
  log,
  className,
}: {
  year?: number;
  monthIndex?: number;
  log: AttendanceLogItem[];
  className?: string;
}) {
  const monthDate = new Date(year, monthIndex, 1);
  const monthLabel = monthDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const firstWeekday = (monthDate.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const logByDate = new Map(log.map((item) => [item.date, item]));

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className={cn("rounded-xl border border-border bg-white p-4", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy">{monthLabel}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
          {(["Present", "Late", "Absent", "Excused"] as AttendanceStatus[]).map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", dayStatusClasses[status])} aria-hidden="true" />
              {status}
            </span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} className="py-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
            {day.slice(0, 1)}
            <span className="sr-only">{day}</span>
          </div>
        ))}
        {cells.map((day, index) => {
          if (day === null) {
            return <div key={`blank-${index}`} aria-hidden="true" className="aspect-square rounded-lg bg-muted/25" />;
          }
          const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const entry = logByDate.get(iso);
          const weekdayIndex = (new Date(year, monthIndex, day).getDay() + 6) % 7;
          const isWeekend = weekdayIndex >= 5;
          return (
            <div
              key={iso}
              title={entry ? `${iso}: ${entry.status}${entry.note ? ` (${entry.note})` : ""}` : iso}
              aria-label={entry ? `${iso}: ${entry.status}` : iso}
              className={cn(
                "flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg border text-[13px] font-semibold tabular-nums",
                entry
                  ? cn("border-transparent", dayStatusSoft[entry.status])
                  : isWeekend
                    ? "border-transparent bg-muted/45 text-muted-foreground/70"
                    : "border-border/70 bg-white text-muted-foreground",
              )}
            >
              <span>{day}</span>
              {entry ? (
                <span className={cn("size-1.5 rounded-full", dayStatusClasses[entry.status])} aria-hidden="true" />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
