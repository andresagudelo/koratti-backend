"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCOP, formatM } from "@/lib/format";

export function VentasDiarias({ data }: { data: { fecha: string; venta: number }[] }) {
  if (data.length === 0) return <p className="mt-4 text-sm text-zinc-400">Sin datos para este mes</p>;
  return (
    <div className="mt-4 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="#e4e4e7" />
          <XAxis dataKey="fecha" tickFormatter={(f: string) => f.slice(8)} tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickFormatter={(v: number) => formatM(v)} tickLine={false} axisLine={false} fontSize={12} width={70} />
          <Tooltip formatter={(v) => formatCOP(Number(v))} labelFormatter={(l) => String(l)} />
          <Bar dataKey="venta" fill="#18181b" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
