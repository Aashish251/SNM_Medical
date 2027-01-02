import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

import { activitySeries } from "../data/activity-series";

export function CampActivityChart({ dates }: { dates: (string | undefined)[] }) {
  const data = activitySeries(dates, "day");
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data}>
        <XAxis
          dataKey="name"
          stroke="var(--muted-foreground)"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="var(--muted-foreground)"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <Area
          type="monotone"
          dataKey="count"
          stroke="currentColor"
          className="text-secondary"
          fill="currentColor"
          fillOpacity={0.1}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
