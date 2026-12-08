import type { ApplicationStatus } from "@/client"

export interface StatusOption {
  value: ApplicationStatus
  label: string
  /** Tailwind classes for the badge (light and dark mode) */
  className: string
}

/** Statuses in pipeline order. Keep in sync with ApplicationStatus in the backend. */
export const STATUS_OPTIONS: StatusOption[] = [
  {
    value: "wishlist",
    label: "Wishlist",
    className:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  },
  {
    value: "applied",
    label: "Applied",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  },
  {
    value: "interview",
    label: "Interview",
    className:
      "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  {
    value: "offer",
    label: "Offer",
    className:
      "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  },
  {
    value: "rejected",
    label: "Rejected",
    className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  },
  {
    value: "withdrawn",
    label: "Withdrawn",
    className: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
]

export const STATUS_VALUES = STATUS_OPTIONS.map((s) => s.value) as [
  ApplicationStatus,
  ...ApplicationStatus[],
]

export function getStatusOption(status: ApplicationStatus): StatusOption {
  return STATUS_OPTIONS.find((s) => s.value === status) ?? STATUS_OPTIONS[1]
}

/** "2026-11-20" -> "20 Nov 2026" (date-only strings are not shifted by time zone) */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "-"
  const [year, month, day] = value.slice(0, 10).split("-").map(Number)
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}
