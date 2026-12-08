import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Briefcase, SearchX } from "lucide-react"
import { useCallback } from "react"
import { z } from "zod"

import { type ApplicationStatus, ApplicationsService } from "@/client"
import AddApplication from "@/components/Applications/AddApplication"
import { ApplicationFilters } from "@/components/Applications/ApplicationFilters"
import { columns } from "@/components/Applications/columns"
import { STATUS_VALUES } from "@/components/Applications/status"
import { DataTable } from "@/components/Common/DataTable"
import PendingApplications from "@/components/Pending/PendingApplications"

// Filters live in the URL, so a filtered view can be bookmarked or shared
const searchSchema = z.object({
  search: z.string().optional().catch(undefined),
  status: z.enum(STATUS_VALUES).optional().catch(undefined),
})

export function getApplicationsQueryOptions(filters: {
  search?: string
  status?: ApplicationStatus
}) {
  return {
    queryKey: ["applications", "list", filters],
    queryFn: async () =>
      (
        await ApplicationsService.readApplications({
          query: {
            skip: 0,
            limit: 100,
            search: filters.search,
            status: filters.status,
          },
        })
      ).data,
  }
}

export const Route = createFileRoute("/_layout/applications")({
  component: Applications,
  validateSearch: searchSchema,
  head: () => ({
    meta: [{ title: "Applications - Job Tracker" }],
  }),
})

function Applications() {
  const { search, status } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const hasFilters = Boolean(search || status)

  const { data, isPending } = useQuery({
    ...getApplicationsQueryOptions({ search, status }),
    placeholderData: keepPreviousData, // keep rows visible while filtering
  })

  const updateFilters = useCallback(
    (next: { search?: string; status?: ApplicationStatus }) =>
      navigate({ search: next, replace: true }),
    [navigate],
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
          <p className="text-muted-foreground">
            Every job you are tracking, from wishlist to offer
          </p>
        </div>
        <AddApplication />
      </div>

      <ApplicationFilters
        search={search ?? ""}
        status={status}
        onChange={updateFilters}
      />

      {isPending ? (
        <PendingApplications />
      ) : data && data.count > 0 ? (
        <>
          <DataTable columns={columns} data={data.data} />
          <p
            className="text-sm text-muted-foreground"
            data-testid="results-count"
          >
            {data.count} {data.count === 1 ? "application" : "applications"}
            {hasFilters ? " match your filters" : ""}
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center text-center py-12">
          <div className="rounded-full bg-muted p-4 mb-4">
            {hasFilters ? (
              <SearchX className="h-8 w-8 text-muted-foreground" />
            ) : (
              <Briefcase className="h-8 w-8 text-muted-foreground" />
            )}
          </div>
          <h3 className="text-lg font-semibold">
            {hasFilters
              ? "No applications match your filters"
              : "You haven't added any applications yet"}
          </h3>
          <p className="text-muted-foreground">
            {hasFilters
              ? "Try a different search or status"
              : "Add your first application to start tracking"}
          </p>
        </div>
      )}
    </div>
  )
}
