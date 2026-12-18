import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { FeeStatus, GradeLetter } from "@/types";

export { colors, fonts, motion, radii, tokens, type DesignTokens } from "./tokens";

/** Merge Tailwind classes without style conflicts. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a Naira amount: ₦125,000 */
export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

/** Compact Naira for chart labels: ₦18.2M */
export function formatNairaMillions(amountMillions: number): string {
  return `₦${amountMillions.toFixed(1)}M`;
}

/** Format ISO date (`2026-12-18`) as `18 Dec 2026`. Accepts Date too. */
export function formatDate(input: string | Date): string {
  const date = typeof input === "string" ? new Date(`${input.length === 10 ? `${input}T00:00:00` : input}`) : input;
  if (Number.isNaN(date.getTime())) return input instanceof Date ? "" : input;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** Format a JS date as `yyyy-mm-dd` for <input type="date">. */
export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Format time part of an ISO date: `10:31 AM` */
export function formatTime(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

/** Initials for an avatar (max 2 letters). */
export function initialsOf(name: string): string {
  const parts = name
    .replace(/^(Mrs\.|Mr\.|Ms\.|Dr\.|Miss)\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Lighthouse grade scale (CA1 20 + CA2 20 + Exam 60 = Total 100).
 * A 70–100 · B 60–69 · C 50–59 · D 40–49 · E 30–39 · F 0–29
 */
export function gradeForScore(total: number): GradeLetter {
  if (total >= 70) return "A";
  if (total >= 60) return "B";
  if (total >= 50) return "C";
  if (total >= 40) return "D";
  if (total >= 30) return "E";
  return "F";
}

export function gradeTone(grade: GradeLetter): "success" | "navy" | "warning" | "muted" | "danger" {
  switch (grade) {
    case "A":
      return "success";
    case "B":
      return "navy";
    case "C":
      return "warning";
    case "D":
    case "E":
      return "muted";
    default:
      return "danger";
  }
}

export function ordinal(n: number): string {
  const rem10 = n % 10;
  const rem100 = n % 100;
  if (rem10 === 1 && rem100 !== 11) return `${n}st`;
  if (rem10 === 2 && rem100 !== 12) return `${n}nd`;
  if (rem10 === 3 && rem100 !== 13) return `${n}rd`;
  return `${n}th`;
}

export function feeStatusTone(status: FeeStatus): "success" | "warning" | "danger" | "navy" {
  switch (status) {
    case "Paid":
      return "success";
    case "Pending":
      return "warning";
    case "Partial":
      return "navy";
    default:
      return "danger";
  }
}

/** Simulated async delay for mock API calls. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
