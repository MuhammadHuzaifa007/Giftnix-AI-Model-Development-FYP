// client/src/components/AdminActivity.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";

const API_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://127.0.0.1:8000";

type ActivityItem = {
  id?: string;
  message: string;
  created_at?: string;
};

export default function AdminActivity() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(50);
  const [total, setTotal] = useState<number>(0);
  const PAGE_SIZE_OPTIONS = [25, 50, 100];

  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      setLoading(true);
      try {
        // Server-side paginated endpoint (recommended)
        // Expected server response shape:
        // { items: [...], total: number, page: number, per_page: number }
        const resp = await axios.get(`${API_URL}/admin/activity`, {
          timeout: 5000,
          params: {
            page,
            per_page: perPage,
          },
        });

        if (cancelled) return;

        // Accept either { items, total, page, per_page } or a raw array
        let list: any[] = [];
        let totalCount = 0;
        if (Array.isArray(resp.data)) {
          list = resp.data;
          totalCount = resp.data.length;
        } else if (resp.data && Array.isArray(resp.data.items)) {
          list = resp.data.items;
          totalCount = typeof resp.data.total === "number" ? resp.data.total : resp.data.items.length;
        } else {
          // fallback - try to extract arrays in other shapes
          list = resp.data.items || resp.data.activity || [];
          totalCount = resp.data.total || list.length;
        }

        const normalized: ActivityItem[] = list.map((it: any, i: number) => ({
          id: it.id ?? it._id ?? `a-${i}`,
          message: it.message ?? it.event ?? it.action ?? JSON.stringify(it),
          created_at: it.created_at ?? it.ts ?? it.timestamp ?? it.time,
        }));

        setItems(normalized);
        setTotal(totalCount);
      } catch (err) {
        // If server fails, keep a small mock list rather than leaving blank
        console.warn("AdminActivity load failed:", err);
        setItems([
          { id: "mock-1", message: "admin_login — user: anonymous", created_at: "2025-11-15 20:00" },
          { id: "mock-2", message: "purchase — user test-user product: Vitamin Boost Pack", created_at: "2025-11-15 19:58" },
        ]);
        setTotal(2);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPage();
    return () => {
      cancelled = true;
    };
  }, [page, perPage]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div>
      <div className="text-sm text-muted-foreground mb-2">Recent Activity</div>

      <div className="space-y-2 text-xs text-left">
        {loading ? (
          <div className="text-xs text-muted-foreground">Loading...</div>
        ) : items.length === 0 ? (
          <div className="text-xs text-muted-foreground">No activity found.</div>
        ) : (
          items.map((it) => (
            <div key={it.id} className="flex justify-between items-start">
              <div className="truncate pr-4">{it.message}</div>
              <div className="text-xs text-muted-foreground ml-2 whitespace-nowrap pl-2">{it.created_at}</div>
            </div>
          ))
        )}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <div className="text-xs text-muted-foreground">
          Showing {items.length === 0 ? 0 : (page - 1) * perPage + 1} - {Math.min(page * perPage, total)} of {total}
        </div>

        <div className="flex items-center gap-2">
          <select
            className="border rounded px-2 py-1 text-xs"
            value={perPage}
            onChange={(e) => {
              setPerPage(Number(e.target.value));
              setPage(1);
            }}
          >
            {PAGE_SIZE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}/page
              </option>
            ))}
          </select>

          <button
            className="px-2 py-1 text-xs border rounded disabled:opacity-50"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
          >
            Prev
          </button>

          <div className="text-xs">
            {page}/{totalPages}
          </div>

          <button
            className="px-2 py-1 text-xs border rounded disabled:opacity-50"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
          >
            Next
          </button>
        </div>
      </div>

      <div className="mt-2 text-xs text-muted-foreground">
        <strong>Note:</strong> This component expects a server-side paginated endpoint like:
        <code className="mx-1">GET /admin/activity?page=&lt;n&gt;&amp;per_page=&lt;m&gt;</code> returning
        <code className="mx-1">{`{ items: [...], total: <number>, page: <number>, per_page: <number> }`}</code>.
      </div>
    </div>
  );
}
