import { Search, X } from "lucide-react"
import { useEffect, useState } from "react"

import type { ApplicationStatus } from "@/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { STATUS_OPTIONS } from "./status"

const ALL = "all"

interface ApplicationFiltersProps {
  search: string
  status: ApplicationStatus | undefined
  onChange: (next: { search?: string; status?: ApplicationStatus }) => void
}

export function ApplicationFilters({
  search,
  status,
  onChange,
}: ApplicationFiltersProps) {
  const [text, setText] = useState(search)

  // Keep the box in sync when the URL changes (e.g. browser back button)
  useEffect(() => setText(search), [search])

  // Debounce typing so we do not call the API on every key press
  useEffect(() => {
    if (text === search) return
    const timer = setTimeout(
      () => onChange({ search: text || undefined, status }),
      300,
    )
    return () => clearTimeout(timer)
  }, [text, search, status, onChange])

  const hasFilters = Boolean(search || status)

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative sm:w-72">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          placeholder="Search company or position"
          aria-label="Search applications"
          className="pl-8"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <Select
        value={status ?? ALL}
        onValueChange={(value) =>
          onChange({
            search: search || undefined,
            status: value === ALL ? undefined : (value as ApplicationStatus),
          })
        }
      >
        <SelectTrigger className="sm:w-44" aria-label="Filter by status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All statuses</SelectItem>
          {STATUS_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hasFilters && (
        <Button
          variant="ghost"
          onClick={() => {
            setText("")
            onChange({})
          }}
        >
          <X className="mr-1 size-4" />
          Clear filters
        </Button>
      )}
    </div>
  )
}
