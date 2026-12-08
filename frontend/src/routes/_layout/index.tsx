import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"

import { type ApplicationStatus, ApplicationsService } from "@/client"
import { StatusBadge } from "@/components/Applications/StatusBadge"
import { formatDate, STATUS_OPTIONS } from "@/components/Applications/status"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import useAuth from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout/")({
  component: Dashboard,
  head: () => ({
    meta: [{ title: "Dashboard - Job Tracker" }],
  }),
})

function StatCard({
  label,
  value,
  to,
  status,
}: {
  label: string
  value: number | undefined
  to?: ApplicationStatus
  status?: string
}) {
  return (
    <Link
      to="/applications"
      search={to ? { status: to } : {}}
      data-testid={`stat-${status ?? "total"}`}
    >
      <Card className="gap-2 py-4 transition-colors hover:bg-muted/50">
        <CardHeader className="px-4">
          <CardDescription>{label}</CardDescription>
        </CardHeader>
        <CardContent className="px-4">
          {value === undefined ? (
            <Skeleton className="h-8 w-12" />
          ) : (
            <span className="text-3xl font-semibold tabular-nums">{value}</span>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}

function Dashboard() {
  const { user: currentUser } = useAuth()

  const { data: stats } = useQuery({
    queryKey: ["applications", "stats"],
    queryFn: async () =>
      (await ApplicationsService.readApplicationStats()).data,
  })

  const { data: recent } = useQuery({
    queryKey: ["applications", "recent"],
    queryFn: async () =>
      (
        await ApplicationsService.readApplications({
          query: { limit: 5, sort: "updated_at", order: "desc" },
        })
      ).data,
  })

  const total = stats?.total
  const active = stats
    ? (stats.by_status.applied ?? 0) + (stats.by_status.interview ?? 0)
    : undefined

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl truncate max-w-sm">
          Hi, {currentUser?.full_name || currentUser?.email} 👋
        </h1>
        <p className="text-muted-foreground">
          {total === undefined
            ? "Loading your job search..."
            : total === 0
              ? "Start by adding the jobs you are applying to."
              : `You are tracking ${total} ${total === 1 ? "application" : "applications"}, ${active} still in progress.`}
        </p>
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
        <StatCard label="Total" value={total} />
        {STATUS_OPTIONS.map((option) => (
          <StatCard
            key={option.value}
            label={option.label}
            value={stats ? (stats.by_status[option.value] ?? 0) : undefined}
            to={option.value}
            status={option.value}
          />
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recently updated</CardTitle>
            <CardDescription>Your latest activity</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/applications">
              View all
              <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recent === undefined ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : recent.data.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Nothing here yet. Add an application from the Applications page.
            </p>
          ) : (
            <ul className="divide-y">
              {recent.data.map((application) => (
                <li
                  key={application.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      {application.position}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {application.company}
                      {application.applied_on
                        ? ` · applied ${formatDate(application.applied_on)}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge status={application.status ?? "applied"} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
