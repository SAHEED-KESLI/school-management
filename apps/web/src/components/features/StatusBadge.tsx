import { Badge } from "@/components/ui/badge";
import { cn, feeStatusTone, gradeTone } from "@/lib/utils";
import type { AttendanceStatus, FeeStatus, GradeLetter } from "@/types";

export function FeeStatusBadge({ status, className }: { status: FeeStatus; className?: string }) {
  const tone = feeStatusTone(status);
  return (
    <Badge variant={tone === "danger" ? "destructive" : tone} className={className}>
      {status}
    </Badge>
  );
}

const attendanceStyles: Record<AttendanceStatus, string> = {
  Present: "border-emerald/25 bg-emerald-soft text-[#065f46]",
  Absent: "border-destructive/20 bg-danger-soft text-destructive",
  Late: "border-amber/30 bg-amber-soft text-warning-foreground",
  Excused: "border-slate-300 bg-slate-100 text-slate-600",
};

export function AttendanceBadge({ status, className }: { status: AttendanceStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn("border", attendanceStyles[status], className)}>
      {status}
    </Badge>
  );
}

const gradeStyles: Record<GradeLetter, string> = {
  A: "border-emerald/25 bg-emerald-soft text-[#065f46]",
  B: "border-navy/15 bg-navy-soft text-navy",
  C: "border-amber/30 bg-amber-soft text-warning-foreground",
  D: "border-slate-300 bg-slate-100 text-slate-600",
  E: "border-slate-300 bg-slate-100 text-slate-600",
  F: "border-destructive/20 bg-danger-soft text-destructive",
};

export function GradeBadge({ grade, className }: { grade: GradeLetter; className?: string }) {
  return (
    <Badge variant="outline" className={cn("border font-bold", gradeStyles[grade], className)} title={`Grade ${grade}`}>
      {grade}
    </Badge>
  );
}

export function gradeBadgeVariant(grade: GradeLetter) {
  return gradeTone(grade);
}
