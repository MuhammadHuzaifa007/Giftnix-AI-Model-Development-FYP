import { useEffect, useState } from "react";

export default function AdminStats() {
  const [stats, setStats] = useState<any>(null);
  useEffect(() => {
    fetch("http://127.0.0.1:8000/admin/stats")
      .then(r => r.json())
      .then(d => setStats(d))
      .catch(() => setStats(null));
  }, []);
  if (!stats) return <div className="rounded-lg border bg-white p-4">Loading stats…</div>;
  return (
    <div className="grid grid-cols-4 gap-4">
      <div className="rounded-lg border bg-white p-4">
        <div className="text-sm text-muted-foreground">Total Transactions</div>
        <div className="text-2xl font-bold">{stats.total_transactions}</div>
      </div>
      <div className="rounded-lg border bg-white p-4">
        <div className="text-sm text-muted-foreground">Fraud Detected</div>
        <div className="text-2xl font-bold">{stats.fraud_count}</div>
      </div>
      <div className="rounded-lg border bg-white p-4">
        <div className="text-sm text-muted-foreground">Total Amount</div>
        <div className="text-2xl font-bold">${Math.round(stats.total_amount)}</div>
      </div>
      <div className="rounded-lg border bg-white p-4">
        <div className="text-sm text-muted-foreground">Fraud Rate</div>
        <div className="text-2xl font-bold">{(stats.fraud_rate*100).toFixed(2)}%</div>
      </div>
    </div>
  );
}
