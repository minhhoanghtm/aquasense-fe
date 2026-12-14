export type PondHealthStatus = "NORMAL" | "WARNING" | "DANGER";

export const pondStatusConfig: Record<PondHealthStatus, { label: string; className: string }> = {
  NORMAL: { label: "Bình thường", className: "bg-[var(--brand-subtle)] text-cyan-400 border border-cyan-500/30" },
  WARNING: { label: "Cảnh báo", className: "bg-[var(--warning-subtle)] text-amber-400 border border-amber-500/30" },
  DANGER: { label: "Nguy hiểm", className: "bg-[var(--danger-subtle)] text-rose-400 border border-rose-500/30" },
};
