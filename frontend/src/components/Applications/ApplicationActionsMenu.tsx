import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowRightLeft, Check, EllipsisVertical } from "lucide-react"
import { useState } from "react"

import {
  type ApplicationStatus,
  ApplicationsService,
  type JobApplicationPublic,
} from "@/client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"
import DeleteApplication from "./DeleteApplication"
import EditApplication from "./EditApplication"
import { getStatusOption, STATUS_OPTIONS } from "./status"

interface ApplicationActionsMenuProps {
  application: JobApplicationPublic
}

export const ApplicationActionsMenu = ({
  application,
}: ApplicationActionsMenuProps) => {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  // Quick status change: a PATCH that sends only the status field
  const statusMutation = useMutation({
    mutationFn: (status: ApplicationStatus) =>
      ApplicationsService.updateApplication({
        path: { id: application.id },
        body: { status },
      }),
    onSuccess: (_, status) => {
      showSuccessToast(`Moved to ${getStatusOption(status).label}`)
      setOpen(false)
    },
    onError: handleError.bind(showErrorToast),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] })
    },
  })

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${application.company}`}
        >
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ArrowRightLeft className="mr-2 size-4" />
            Move to
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {STATUS_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                disabled={
                  option.value === application.status ||
                  statusMutation.isPending
                }
                onClick={() => statusMutation.mutate(option.value)}
              >
                {option.value === application.status ? (
                  <Check />
                ) : (
                  <span className="size-4" />
                )}
                {option.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <EditApplication
          application={application}
          onSuccess={() => setOpen(false)}
        />
        <DeleteApplication
          application={application}
          onSuccess={() => setOpen(false)}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
