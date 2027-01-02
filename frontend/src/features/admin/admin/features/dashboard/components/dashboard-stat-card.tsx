import type { LucideIcon } from "lucide-react";
import { Card } from "@admin/components/ui/card";
import { cn } from "@admin/lib/utils";

export type DashboardStatCardProps = {
  label: string;
  value: number | string;
  icon: LucideIcon;
  color: string;
  description: string;
};

export function DashboardStatCard({ label, value, icon: Icon, color, description }: DashboardStatCardProps) {
  return (
    <Card className="group relative row-span-3 grid min-w-0 grid-rows-subgrid gap-y-1 overflow-hidden rounded-xl bg-card px-3 pb-3 pt-4 shadow-xs transition-shadow hover:shadow-md @3xl/content:pb-4 @7xl/content:px-4">
      <div className="absolute inset-x-0 top-0 h-1" style={{
        background: `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 38%, transparent))`,
      }} />
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className={cn("min-w-0 break-words font-bold tracking-tight tabular-nums",
          typeof value === "number" ? "text-3xl leading-none" : "text-lg leading-tight")}>
          {typeof value === "number" ? value.toLocaleString() : value}
        </span>
        <div className="grid size-11 shrink-0 place-items-center rounded-xl @lg/content:size-12"
          style={{ color, backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)` }}>
          <Icon aria-hidden className="size-7 transition-transform group-hover:scale-105" />
        </div>
      </div>
      <p className="text-sm font-semibold leading-tight">{label}</p>
      <p className="text-xs leading-4 text-slate-600 dark:text-slate-300">{description}</p>
    </Card>
  );
}
