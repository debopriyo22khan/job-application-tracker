import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Pencil } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"

import {
  ApplicationsService,
  type JobApplicationPublic,
  type JobApplicationUpdate,
} from "@/client"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Form } from "@/components/ui/form"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"
import {
  ApplicationFormFields,
  type ApplicationFormValues,
  applicationFormSchema,
  applicationToFormValues,
  formValuesToPayload,
} from "./ApplicationFormFields"

interface EditApplicationProps {
  application: JobApplicationPublic
  onSuccess: () => void
}

const EditApplication = ({ application, onSuccess }: EditApplicationProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: applicationToFormValues(application),
  })

  const mutation = useMutation({
    mutationFn: (data: JobApplicationUpdate) =>
      ApplicationsService.updateApplication({
        path: { id: application.id },
        body: data,
      }),
    onSuccess: () => {
      showSuccessToast("Application updated")
      setIsOpen(false)
      onSuccess()
    },
    onError: handleError.bind(showErrorToast),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] })
    },
  })

  const onSubmit = (values: ApplicationFormValues) => {
    mutation.mutate(formValuesToPayload(values))
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (open) form.reset(applicationToFormValues(application))
        setIsOpen(open)
      }}
    >
      <DropdownMenuItem
        onSelect={(e) => e.preventDefault()}
        onClick={() => {
          form.reset(applicationToFormValues(application))
          setIsOpen(true)
        }}
      >
        <Pencil />
        Edit Application
      </DropdownMenuItem>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Edit Application</DialogTitle>
              <DialogDescription>
                {application.position} at {application.company}
              </DialogDescription>
            </DialogHeader>
            <ApplicationFormFields form={form} />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" disabled={mutation.isPending}>
                  Cancel
                </Button>
              </DialogClose>
              <LoadingButton type="submit" loading={mutation.isPending}>
                Save
              </LoadingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export default EditApplication
