import type { UseFormReturn } from "react-hook-form"
import { z } from "zod"

import type { JobApplicationCreate, JobApplicationPublic } from "@/client"
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { STATUS_OPTIONS, STATUS_VALUES } from "./status"

/** Client-side rules mirror the backend so users see errors before submitting. */
export const applicationFormSchema = z.object({
  company: z
    .string()
    .trim()
    .min(1, { message: "Company is required" })
    .max(255, { message: "Company is too long" }),
  position: z
    .string()
    .trim()
    .min(1, { message: "Position is required" })
    .max(255, { message: "Position is too long" }),
  status: z.enum(STATUS_VALUES),
  location: z.string().max(255),
  job_url: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), {
      message: "Enter a link starting with http:// or https://",
    }),
  salary_range: z.string().max(100),
  applied_on: z.string(),
  notes: z.string().max(5000, { message: "Notes are too long" }),
})

export type ApplicationFormValues = z.infer<typeof applicationFormSchema>

export const emptyApplicationValues: ApplicationFormValues = {
  company: "",
  position: "",
  status: "applied",
  location: "",
  job_url: "",
  salary_range: "",
  applied_on: "",
  notes: "",
}

export function applicationToFormValues(
  application: JobApplicationPublic,
): ApplicationFormValues {
  return {
    company: application.company,
    position: application.position,
    status: application.status ?? "applied",
    location: application.location ?? "",
    job_url: application.job_url ?? "",
    salary_range: application.salary_range ?? "",
    applied_on: application.applied_on ?? "",
    notes: application.notes ?? "",
  }
}

/** Form strings -> API payload: blank optional fields are sent as null. */
export function formValuesToPayload(
  values: ApplicationFormValues,
): JobApplicationCreate {
  const orNull = (v: string) => (v.trim() === "" ? null : v.trim())
  return {
    company: values.company.trim(),
    position: values.position.trim(),
    status: values.status,
    location: orNull(values.location),
    job_url: orNull(values.job_url),
    salary_range: orNull(values.salary_range),
    applied_on: orNull(values.applied_on),
    notes: orNull(values.notes),
  }
}

interface ApplicationFormFieldsProps {
  form: UseFormReturn<ApplicationFormValues>
}

/** The fields shared by the Add and Edit dialogs. */
export function ApplicationFormFields({ form }: ApplicationFormFieldsProps) {
  return (
    <div className="grid gap-4 py-4 sm:grid-cols-2">
      <FormField
        control={form.control}
        name="company"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Company <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="e.g. Accenture" {...field} required />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="position"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Position <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <Input
                placeholder="e.g. Associate Software Engineer"
                {...field}
                required
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Status</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger className="w-full" aria-label="Status">
                  <SelectValue placeholder="Select a status" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="applied_on"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Applied on</FormLabel>
            <FormControl>
              <Input type="date" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="location"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Location</FormLabel>
            <FormControl>
              <Input placeholder="e.g. Bengaluru / Remote" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="salary_range"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Salary range</FormLabel>
            <FormControl>
              <Input placeholder="e.g. 4.5 - 6.5 LPA" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="job_url"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Job posting link</FormLabel>
            <FormControl>
              <Input type="url" placeholder="https://..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Notes</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Recruiter name, interview rounds, follow-up dates..."
                rows={3}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}
