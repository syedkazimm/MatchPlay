"use client";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Cell, PieChart, Pie } from "recharts";

const axis = { stroke: "#4d5d76", fontSize: 13 };

export function RatingChart({ data }: { data: { label: string; rating: number }[] }) {
  return (
    <div className="h-48 w-full" role="img" aria-label="Rating history chart">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#d3dbe6" strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={axis} tickLine={false} />
          <YAxis domain={["dataMin - 0.2", "dataMax + 0.2"]} tick={axis} tickLine={false} tickFormatter={(v) => Number(v).toFixed(1)} />
          <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #d3dbe6", borderRadius: 12, color: "#12233d" }} formatter={(v) => [Number(v).toFixed(2), "Rating"]} />
          <Line type="monotone" dataKey="rating" stroke="#1b55b8" strokeWidth={3} dot={{ r: 4, fill: "#1b55b8" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MoneyBars({ data, height = 260 }: { data: { name: string; value: number; color?: string }[]; height?: number }) {
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Revenue by stream chart">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#d3dbe6" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={axis} tickLine={false} />
          <YAxis tick={axis} tickLine={false} tickFormatter={(v) => (v >= 1e6 ? `${v / 1e6}M` : v >= 1e3 ? `${v / 1e3}K` : String(v))} />
          <Tooltip cursor={{ fill: "rgba(27,85,184,.08)" }} contentStyle={{ background: "#ffffff", border: "1px solid #d3dbe6", borderRadius: 12, color: "#12233d" }} formatter={(v) => [`Rs ${Number(v).toLocaleString("en-US")}`, ""]} />
          <Bar dataKey="value" radius={[8, 8, 0, 0]}>
            {data.map((d, i) => <Cell key={i} fill={d.color ?? "#1b55b8"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data }: { data: { name: string; value: number; color: string }[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Revenue split chart">
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3} stroke="none">
            {data.map((d, i) => <Cell key={i} fill={d.color} />)}
          </Pie>
          <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #d3dbe6", borderRadius: 12, color: "#12233d" }} formatter={(v, n) => [`Rs ${Number(v).toLocaleString("en-US")}`, n]} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SignupsChart({ data }: { data: { label: string; signups: number }[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Signups per day chart">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#d3dbe6" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} interval={4} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} />
          <Tooltip cursor={{ fill: "rgba(27,85,184,.08)" }} contentStyle={{ background: "#ffffff", border: "1px solid #d3dbe6", borderRadius: 8, color: "#12233d" }} formatter={(v) => [String(v), "Signups"]} />
          <Bar dataKey="signups" fill="#1b55b8" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
