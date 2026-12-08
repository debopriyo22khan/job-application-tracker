import type { ApplicationStatus } from "@/client"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { getStatusOption } from "./status"

interface StatusBadgeProps {
  status: ApplicationStatus
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const option = getStatusOption(status)
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent", option.className, className)}
      data-testid="status-badge"
    >
      {option.label}
    </Badge>
  )
}
