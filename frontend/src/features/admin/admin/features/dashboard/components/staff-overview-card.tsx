import { Card, CardContent } from "@admin/components/ui/card";
import { cn } from "@admin/lib/utils";
import { DEFAULT_PROFILE_IMAGE } from "@assets/index";
import { imageMap } from "@shared/config/imageMap";

export type StaffOverviewCardProps = {
  title: string;
  value: number;
  color?: string;
  image?: string;
  percentage?: number;
  className?: string;
};

export function StaffOverviewCard({
  title,
  value,
  color = "#2563EB",
  image,
  percentage,
  className,
}: StaffOverviewCardProps) {
  // Resolve image from imageMap if not directly provided
  const resolvedImage =
    image || imageMap[title] || imageMap[title.replace(/s$/, "")] || DEFAULT_PROFILE_IMAGE;

  return (
    <Card
      className={cn(
        "group relative min-w-0 gap-0 overflow-hidden py-0 rounded-xl border border-slate-200/90 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-card dark:hover:border-slate-700",
        className
      )}
    >
      {/* Top micro-color stripe */}
      <div
        className="h-1 w-full"
        style={{ backgroundColor: color }}
      />

      <CardContent className="flex flex-1 flex-col items-center justify-center gap-2 px-2.5 py-3 @md/content:flex-row @md/content:justify-start @3xl/content:py-3.5 @7xl/content:gap-3 @7xl/content:px-3">
        <img
          src={resolvedImage}
          alt=""
          className="size-14 shrink-0 rounded-xl bg-white object-contain transition-transform duration-200 group-hover:scale-105 @6xl/content:size-13 @7xl/content:size-14"
          onError={({ currentTarget }) => {
            if (currentTarget.getAttribute("src") !== DEFAULT_PROFILE_IMAGE) currentTarget.src = DEFAULT_PROFILE_IMAGE;
          }}
        />
        <div className="min-w-0 max-w-full text-center @md/content:text-left">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 tabular-nums @md/content:justify-start">
            <span className="text-2xl font-extrabold leading-tight tracking-tight" style={{ color }}>
              {value.toLocaleString()}
            </span>
            {percentage !== undefined && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {value > 0 && percentage === 0 ? "<1" : percentage}%<span className="sr-only"> of assigned users</span>
              </span>
            )}
          </div>
          <p className="mt-0.5 break-words text-[0.8125rem] font-semibold leading-tight text-slate-800 dark:text-slate-200">
            {title}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
