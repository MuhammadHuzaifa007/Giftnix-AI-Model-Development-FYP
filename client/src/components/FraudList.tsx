// client/src/components/FraudList.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";

const API_URL = (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) || "http://127.0.0.1:8000";

interface FraudListProps {
  compact?: boolean;
}

export default function FraudList({ compact = false }: FraudListProps) {
  const [items, setItems] = useState<any[]>([]);
  const [count, setCount] = useState<number>(0);
  const [minProba, setMinProba] = useState<number>(0.5);
  const [flaggedOnly, setFlaggedOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState<number>(1);
  const pageSize = 10; // client page size (server-side pagination recommended)

  useEffect(() => {
    fetchFrauds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minProba, flaggedOnly]);

  async function fetchFrauds() {
    setLoading(true);
    try {
      // If you later add server-side pagination, add page & page_size to query here
      const resp = await axios.get(`${API_URL}/admin/frauds`, {
        params: {
          min_proba: minProba,
          flagged_only: flaggedOnly ? "true" : "false",
          // page: page, page_size: pageSize   // << server-side pagination: implement on backend and uncomment
        },
        timeout: 5000,
      });
      const data = resp.data || { items: [], count: 0 };

      // Some servers return array directly. Normalize:
      if (Array.isArray(data)) {
        setItems(data);
        setCount(data.length);
      } else {
        setItems(data.items || []);
        setCount(data.count ?? (data.items || []).length);
      }

      setPage(1); // reset to first page when filters change
    } catch (err) {
      console.error("Failed to load fraud list", err);
      setItems([]);
      setCount(0);
    } finally {
      setLoading(false);
    }
  }

  // Client-side paging (if server does not support paging yet)
  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return (
    <div className={compact ? "text-sm" : ""}>
      <div className="flex gap-2 mb-3 items-center">
        <input
          type="number"
          step="0.01"
          min={0}
          max={1}
          value={minProba}
          onChange={(e) => setMinProba(Number(e.target.value))}
          className="border p-2 rounded w-28"
          title="min probability (0.0 - 1.0)"
        />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} />
          flagged only
        </label>
        <button onClick={fetchFrauds} disabled={loading} className="ml-2 bg-blue-600 text-white px-3 py-1 rounded">
          {loading ? "Loading..." : "Apply"}
        </button>
        <div className="ml-auto text-sm text-muted-foreground">
          {count} matched
        </div>
      </div>

      <div className="space-y-3">
        {pageItems.length === 0 && <div className="text-sm text-muted-foreground">No suspicious orders found.</div>}
        {pageItems.map((o) => {
          const pred = o.prediction || {};
          const proba = pred.proba ?? pred["Fraud Probability"] ?? null;
          const cls = pred.cls ?? pred["Predicted Class"] ?? null;
          return (
            <div key={o.id || o._id || `${o.user_id}-${o.placed_at}`} className={`p-3 rounded border bg-white ${compact ? "text-sm" : ""}`}>
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-semibold">{o.productName || o.product || "Unknown product"}</div>
                  <div className="text-xs text-muted-foreground">
                    {o.user_id || o.billing?.name || "unknown"} • {o.placed_at || o.created_at || ""}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium">${(Number(o.total_amount ?? 0)).toFixed(2)}</div>
                  <div className="text-xs text-muted-foreground">{proba !== null ? `${(proba * 100).toFixed(0)}%` : "—"}</div>
                </div>
              </div>

              <div className="mt-2 text-sm text-gray-700">
                <div>Shipping same as billing: {JSON.stringify(o.shipping) === JSON.stringify(o.billing) ? "yes" : "no"}</div>
                <div>Prediction: proba={proba ?? "n/a"} cls={cls ?? "n/a"}</div>
              </div>

              <div className="mt-2 flex gap-2">
                <button
                  className="px-2 py-1 border rounded text-sm bg-red-600 text-white"
                  onClick={() => adminFlagOrder(o.id || o._id || o.orderId, true)}
                >
                  Flag
                </button>
                <button
                  className="px-2 py-1 border rounded text-sm"
                  onClick={() => adminFlagOrder(o.id || o._id || o.orderId, false)}
                >
                  Unflag
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination controls (client-side). If you implement server-side pagination, remove this and pass page param above */}
      {items.length > pageSize && (
        <div className="mt-3 flex items-center gap-2">
          <button className="px-3 py-1 border rounded" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
            Prev
          </button>
          <div className="text-sm">Page {page} / {Math.ceil(items.length / pageSize)}</div>
          <button className="px-3 py-1 border rounded" onClick={() => setPage((p) => Math.min(Math.ceil(items.length / pageSize), p + 1))} disabled={page >= Math.ceil(items.length / pageSize)}>
            Next
          </button>
        </div>
      )}

      <div className="mt-3 text-xs text-muted-foreground">
        Tip: for large datasets implement server-side pagination. Example: <code>/admin/frauds?min_proba=0.6&flagged_only=false&page=1&page_size=50</code>.
      </div>
    </div>
  );

  // helper to flag/unflag an order via admin endpoint
  async function adminFlagOrder(orderId: string, flagged: boolean) {
    try {
      if (!orderId) {
        console.warn("Missing order id for flag/unflag");
        return;
      }
      await axios.post(`${API_URL}/admin/orders/${orderId}/flag`, { flagged });
      // refresh after success
      fetchFrauds();
    } catch (err) {
      console.error("Failed to (un)flag order", err);
    }
  }
}
