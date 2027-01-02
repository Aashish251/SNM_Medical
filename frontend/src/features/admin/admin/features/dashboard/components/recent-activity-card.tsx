import { cn } from "@admin/lib/utils";
import { UserCheck, Stethoscope, Droplets, FileSpreadsheet, Clock } from "lucide-react";

export type RecentActivityItem = {
  id: string | number;
  title: string;
  description: string;
  timestamp: string;
  type: "registration" | "camp" | "staff" | "report" | "patient";
  badge?: string;
};

const typeConfig = {
  registration: {
    color: "#2563EB",
    bg: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400",
    icon: UserCheck,
  },
  patient: {
    color: "#059669",
    bg: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400",
    icon: Stethoscope,
  },
  camp: {
    color: "#DC2626",
    bg: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400",
    icon: Droplets,
  },
  staff: {
    color: "#7C3AED",
    bg: "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400",
    icon: UserCheck,
  },
  report: {
    color: "#D97706",
    bg: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400",
    icon: FileSpreadsheet,
  },
};

export function RecentActivityCard({
  activity,
  className,
}: {
  activity: RecentActivityItem;
  className?: string;
}) {
  const config = typeConfig[activity.type] || typeConfig.registration;
  const Icon = config.icon;

  return (
    <div
      className={cn("flex min-w-0 items-center gap-3 px-4 py-3 hover:bg-muted/50", className)}
    >
      <div className={cn("grid size-11 shrink-0 place-items-center rounded-xl", config.bg)}>
        <Icon aria-hidden className="size-6" />
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-sm font-semibold">{activity.title}</p>
            {activity.badge && (
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">{activity.badge}</span>
            )}
          </div>
          <p className="mt-0.5 break-words text-sm text-slate-600 dark:text-slate-300">
            {activity.description}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <Clock aria-hidden className="size-4" />
          <span>{activity.timestamp}</span>
        </div>
      </div>
    </div>
  );
}
