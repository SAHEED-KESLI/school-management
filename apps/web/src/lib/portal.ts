import { downloadPdf } from "@/lib/pdf";
import { PERIODS } from "@/lib/mock";
import { ordinal } from "@/lib/utils";
import type { DayName, StudentPortalData } from "@/types";

const HONORIFICS = new Set(["Mr.", "Mrs.", "Ms.", "Miss", "Dr.", "Prof."]);

/** One-decimal average label: 84.5, 88.0, 82.0. */
export function formatAverage(value: number): string {
  return value.toFixed(1);
}

/** "Mrs. Ngozi Okafor" → "Mrs. Okafor"; "Ms. Folashade Adewale" → "Ms. Adewale". */
export function honorificName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  const first = parts[0]!;
  if (HONORIFICS.has(first) && parts.length > 1) return `${first} ${parts[parts.length - 1]}`;
  return parts[parts.length - 1]!;
}

/** "2026-12-18" → "Fri, 18 Dec 2026". */
export function formatLongDate(isoDate: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
}

/** Period start in 12-hour form: Period 2 → "09:00 AM". */
export function periodStartLabel(periodIndex: number): string {
  const period = PERIODS.find((item) => item.index === periodIndex);
  const start = period?.time.split(/[–-]/)[0]?.trim() ?? "";
  const [hourPart, minutePart] = start.split(":");
  const hour = Number(hourPart);
  if (!Number.isFinite(hour)) return period?.time ?? "";
  const minute = (minutePart ?? "00").trim();
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, "0")}:${minute.padStart(2, "0")} ${suffix}`;
}

export const DAY_FULL_NAME: Record<DayName, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
};

/**
 * Generates and downloads the official Term 1 student report card PDF.
 * Returns the file name so callers can show confirmation feedback.
 * // TODO: Replace with real API - Phase Backend (server-rendered PDF)
 */
export function downloadStudentReportCard(portal: StudentPortalData): string {
  const safeName = `${portal.fullName.trim().replace(/\s+/g, "_")}_Term1_ReportCard.pdf`;
  downloadPdf({
    fileName: safeName,
    title: "Term 1 Report Card",
    subtitle: `${portal.fullName} • ${portal.className} • ${portal.admissionNo}`,
    badge: `Overall Average: ${formatAverage(portal.average)}% (${portal.grade}) • ${ordinal(portal.position)} of ${portal.classSize}`,
    meta: [
      "2026/2027 Academic Session • First Term",
      `Attendance: ${portal.attendanceRate.toFixed(1)}% (${portal.presentDays} Present, ${portal.absentDays} Absent)`,
      "Status: Published",
    ],
    rows: [
      { label: "Student", value: portal.fullName },
      { label: "Admission No.", value: portal.admissionNo },
      { label: "Class", value: portal.className },
      { label: "Parent / Guardian", value: portal.parentName },
      { label: "Overall Average", value: `${formatAverage(portal.average)}% (Grade ${portal.grade})`, bold: true },
      { label: "Class Position", value: `${ordinal(portal.position)} of ${portal.classSize}` },
    ],
    tableHeader: ["Subject", "CA 1 (20)", "CA 2 (20)", "Exam (60)", "Total (100)", "Grade"],
    tableRows: portal.results.map((result) => [
      result.subject,
      String(result.ca1),
      String(result.ca2),
      String(result.exam),
      `${result.total}%`,
      result.grade,
    ]),
    footer: [
      "Lighthouse Schools • Victoria Island, Lagos",
      "Official Term 1 report card. Results are published and locked by the School Admin.",
    ],
  });
  return safeName;
}
