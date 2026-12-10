import { day, type Entry } from "./model";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
export function WeightHistory({
  rows,
  imperial,
  tz,
}: {
  rows: Entry[];
  imperial: boolean;
  tz: string;
}) {
  if (!rows.length) return null;
  const data = [...rows]
    .sort((a, b) => String(a.logged_at).localeCompare(String(b.logged_at)))
    .map((r) => ({
      date: day(new Date(String(r.logged_at)), tz),
      weight: Number(
        (Number(r.weight_kg) * (imperial ? 2.20462 : 1)).toFixed(2),
      ),
    }));
  return (
    <div className="chart">
      <ResponsiveContainer>
        <LineChart data={data}>
          <XAxis dataKey="date" />
          <YAxis domain={["auto", "auto"]} />
          <Tooltip />
          <Line
            dataKey="weight"
            name={imperial ? "Weight (lb)" : "Weight (kg)"}
            stroke="#557358"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
