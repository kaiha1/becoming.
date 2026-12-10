import {
  ResponsiveContainer,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Bar,
  Tooltip,
  Cell,
} from "recharts";
import { type Entry, entries, shift, dateOf } from "./model";
export function Chart({
  rows,
  date,
  tz,
  field = "duration_minutes",
}: {
  rows: Entry[];
  date: string;
  tz: string;
  field?: string;
}) {
  const start = shift(date, -((dateOf(date).getDay() + 6) % 7));
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = shift(start, i);
    return {
      name: dateOf(d).toLocaleDateString("en", { weekday: "short" }),
      value: entries(rows, d, tz).reduce((a, r) => a + Number(r[field]), 0),
      d,
    };
  });
  return (
    <div
      className="chart"
      role="group"
      aria-label={data.map((r) => r.name + " " + r.value).join(", ")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ left: -26, right: 4, top: 8, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="#dce3d9"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            domain={[
              0,
              (max: number) => Math.max(max, field === "amount_ml" ? 500 : 40),
            ]}
            tick={{ fontSize: 10 }}
          />
          <Tooltip cursor={{ fill: "#edf1ea" }} />
          <Bar
            dataKey="value"
            name={field === "amount_ml" ? "Water (ml)" : "Movement (min)"}
            maxBarSize={28}
            radius={[3, 3, 0, 0]}
          >
            {data.map((d) => (
              <Cell key={d.d} fill={d.d === date ? "#183e2c" : "#96ad91"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
