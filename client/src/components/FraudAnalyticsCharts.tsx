// client/src/components/FraudAnalyticsCharts.tsx
import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import {
  PieChart, Pie, Cell,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, PieChart as PieChartIcon, BarChart3 } from "lucide-react";

const API_URL = (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) || "http://127.0.0.1:8000";
const POLL_MS = 5000;

export default function FraudAnalyticsCharts({ userType = "admin" }: { userType?: "user" | "admin" }) {
  const [stats, setStats] = useState<any>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    async function fetchAll() {
      try {
        const [sResp, oResp] = await Promise.all([
          axios.get(`${API_URL}/admin/stats`, { timeout: 4000 }).then(r => r.data).catch(() => null),
          axios.get(`${API_URL}/admin/recent-orders?limit=12`, { timeout: 4000 }).then(r => r.data.items || r.data).catch(() => [])
        ]);
        if (!mounted.current) return;
        if (sResp) setStats(sResp);
        if (Array.isArray(oResp)) setRecentOrders(oResp);
      } catch (e) {
        // silent — keep previous data
        console.warn("Realtime fetch error", e);
      }
    }

    fetchAll();
    const id = setInterval(fetchAll, POLL_MS);
    return () => { mounted.current = false; clearInterval(id); };
  }, []);

  // derive small sets for charts with safe fallbacks
  const fraudVsLegit = [
    { name: "Legitimate", value: (stats && 100 - (stats.fraud_rate * 100)) ?? 98.2, count: stats?.total_transactions ? Math.round(stats.total_transactions * (1 - stats.fraud_rate || 0)) : 0, color: "hsl(var(--chart-2))" },
    { name: "Fraudulent", value: (stats && stats.fraud_rate * 100) ?? 1.8, count: stats?.fraud_count ?? 0, color: "hsl(var(--destructive))" }
  ];

  const monthlyTrends = (stats && stats.daily_counts)
    ? Object.entries(stats.daily_counts).slice(0, 12).map(([d, c]) => ({ month: d, fraud: 0, legitimate: c }))
    : [
        { month: "Jan", fraud: 15, legitimate: 1200, accuracy: 99.1 },
        { month: "Feb", fraud: 22, legitimate: 1450, accuracy: 98.8 }
      ];

  // small tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    return (
      <div className="bg-card border rounded-lg p-3 shadow-lg">
        <p className="font-medium">{label}</p>
        {payload.map((entry: any, i: number) => <p key={i} className="text-sm" style={{ color: entry.color }}>{entry.name}: {entry.value}</p>)}
      </div>
    );
  };

  if (userType === "user") {
    // simple user view: use recentOrders instead of mock
    const userData = recentOrders.slice(0, 6).map((o: any, i: number) => ({ month: `#${i+1}`, purchases: o.quantity || 1, amount: o.total_amount || 0 }));
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /> My Purchase History</CardTitle>
            <CardDescription>Live purchase feed (latest)</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={userData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="purchases" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" /> Spending Trends</CardTitle>
            <CardDescription>Recent amounts</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={userData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="amount" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    );
  }

  // admin — full realtime view
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><PieChartIcon className="h-5 w-5 text-primary" /> Fraud vs Legitimate Transactions</CardTitle>
            <CardDescription>Realtime distribution (from /admin/stats)</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={fraudVsLegit} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4} dataKey="value" label={({ name, value }) => `${name}: ${Number(value).toFixed(1)}%`}>
                  {fraudVsLegit.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="mt-4 space-y-2">
              {fraudVsLegit.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                  </div>
                  <span className="font-medium">{item.count.toLocaleString()} ({Number(item.value).toFixed(1)}%)</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" /> Detection Accuracy Trends</CardTitle>
            <CardDescription>Realtime metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis domain={[98, 100]} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="accuracy" stroke="hsl(var(--chart-1))" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /> Monthly Fraud Detection</CardTitle>
            <CardDescription>Realtime counts</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="fraud" fill="hsl(var(--destructive))" />
                <Bar dataKey="legitimate" fill="hsl(var(--chart-2))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
            <CardDescription>Live order feed (most recent)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              {recentOrders.length === 0 ? (
                <div className="text-muted-foreground">No recent orders</div>
              ) : recentOrders.map((o: any) => (
                <div key={o.id} className="flex justify-between items-center p-2 bg-muted rounded">
                  <div>
                    <div className="font-medium">{o.productName}</div>
                    <div className="text-xs text-muted-foreground">{o.billing?.fullName ?? o.billing?.name ?? "—"}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{o.currency ?? "USD"} {Number(o.total_amount ?? 0).toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">{o.placed_at ? new Date(o.placed_at).toLocaleString() : "—"}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
