import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

import { activitySeries } from "../data/activity-series";

export function RegistrationTrendChart({ dates }: { dates: (string | undefined)[] }) {
  const data = activitySeries(dates, "month");
  return (
    <ResponsiveContainer width="100%" height={350}>
      <BarChart data={data}>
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
        <Bar
          dataKey="count"
          fill="currentColor"
          radius={[4, 4, 0, 0]}
          className="fill-primary"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
