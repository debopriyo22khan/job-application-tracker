import type { ColumnDef } from "@tanstack/react-table"
import { ExternalLink, MapPin } from "lucide-react"

import type { JobApplicationPublic } from "@/client"
import type { DataTableFeatures } from "@/components/Common/DataTable"
import { ApplicationActionsMenu } from "./ApplicationActionsMenu"
import { StatusBadge } from "./StatusBadge"
import { formatDate } from "./status"

export const columns: ColumnDef<DataTableFeatures, JobApplicationPublic>[] = [
  {
    accessorKey: "company",
    header: "Company",
    cell: ({ row }) => {
      const { company, job_url } = row.original
      return (
        <div className="flex items-center gap-1.5">
          <span className="font-medium">{company}</span>
          {job_url && (
            <a
              href={job_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground"
              aria-label={`Open the ${company} job posting`}
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      )
    },
  },
  {
    accessorKey: "position",
    header: "Position",
    cell: ({ row }) => (
      <span className="max-w-xs truncate block">{row.original.position}</span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <StatusBadge status={row.original.status ?? "applied"} />
    ),
  },
  {
    accessorKey: "location",
    header: "Location",
    cell: ({ row }) =>
      row.original.location ? (
        <span className="flex items-center gap-1 text-muted-foreground">
          <MapPin className="size-3.5" />
          {row.original.location}
        </span>
      ) : (
        <span className="text-muted-foreground">-</span>
      ),
  },
  {
    accessorKey: "applied_on",
    header: "Applied on",
    cell: ({ row }) => (
      <span className="text-muted-foreground whitespace-nowrap">
        {formatDate(row.original.applied_on)}
      </span>
    ),
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <div className="flex justify-end">
        <ApplicationActionsMenu application={row.original} />
      </div>
    ),
  },
]
