/**
 * Lighthouse Schools design tokens.
 * Source of truth: AGENTS.md + design/stitch-reference/
 * Re-used by charts, PDF exports and any place that needs raw values.
 */
export const colors = {
  navy: "#0F2A4A",
  onNavy: "#FFFFFF",
  emerald: "#10B981",
  /** Accessible deep-emerald used for primary actions / white text pairs. */
  emeraldDeep: "#047857",
  onEmerald: "#FFFFFF",
  emeraldSoft: "#D1FAE5",
  amber: "#F59E0B",
  onAmber: "#451A03",
  amberSoft: "#FEF3C7",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  slateBody: "#1E293B",
  slateMuted: "#64748B",
  border: "#E2E8F0",
  input: "#CBD5E1",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2",
  navySoft: "#E8EEF5",
} as const;

export const fonts = {
  sans: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
} as const;

export const motion = {
  state: { duration: 120, easing: "ease-out" },
  surfaceEnter: { duration: 200, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  surfaceExit: { duration: 150, easing: "cubic-bezier(0.3, 0, 1, 1)" },
} as const;

export const radii = {
  sm: 4,
  md: 6,
  lg: 10,
  xl: 12,
  "2xl": 16,
  full: 9999,
} as const;

export const tokens = {
  colors,
  fonts,
  motion,
  radii,
} as const;

export type DesignTokens = typeof tokens;
