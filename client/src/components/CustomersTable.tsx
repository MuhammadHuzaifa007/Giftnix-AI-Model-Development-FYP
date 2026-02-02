// client/src/components/CustomersTable.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";

const API_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://127.0.0.1:8000";

type Customer = {
  id?: string;
  username?: string;
  name?: string;
  joined?: string;
  total_spent?: number;
};

export default function CustomersTable() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        // Server-side paginated endpoint expected:
        // GET /admin/customers?page=&per_page=&q=
        const resp = await axios.get(`${API_URL}/admin/customers`, {
          timeout: 5000,
          params: {
            page,
            per_page: perPage,
            q: query || undefined,
          },
        });

        if (cancelled) return;

        let list: any[] = [];
        let totalCount = 0;

        if (Array.isArray(resp.data)) {
          list = resp.data;
          totalCount = resp.data.length;
        } else if (resp.data && Array.isArray(resp.data.items)) {
          list = resp.data.items;
          totalCount = typeof resp.data.total === "number" ? resp.data.total : resp.data.items.length;
        } else {
          list = resp.data.items || resp.data.customers || [];
          totalCount = resp.data.total || list.length;
        }

        const normalized = list.map((c: any, i: number) => ({
          id: c.id ?? c._id ?? `c-${i}`,
          username: c.username ?? c.user_name ?? c.email ?? "",
          name: c.name ?? `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim(),
          joined: c.joined_at ?? c.created_at ?? c.registered_at,
          total_spent: Number(c.total_spent || c.total || 0),
        }));

        setCustomers(normalized);
        setTotal(totalCount);
      } catch (err) {
        console.warn("Failed to load customers:", err);
        setCustomers([
          { id: "u1", username: "aoun", name: "SYED MUHAMMAD AOUN SHAH", joined: "2025-11-08T16:55:06Z", total_spent: 245 },
          { id: "u2", username: "testuser", name: "Test User", joined: "2025-10-01T12:00:00Z", total_spent: 1200 },
        ]);
        setTotal(2);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [page, perPage, query]);

  const start = (page - 1) * perPage;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <input
          className="border p-2 rounded text-sm w-64"
          placeholder="Search username or name..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        <div className="text-xs text-muted-foreground">{loading ? "Loading..." : `${total} customers`}</div>
      </div>

      <div className="overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="pb-2">Username</th>
              <th className="pb-2">Name</th>
              <th className="pb-2">Joined</th>
              <th className="pb-2">Total Spent</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="py-2">{c.username}</td>
                <td className="py-2">{c.name}</td>
                <td className="py-2">{c.joined}</td>
                <td className="py-2">{c.total_spent ? `$${c.total_spent.toLocaleString()}` : "$0"}</td>
              </tr>
            ))}

            {!loading && customers.length === 0 && (
              <tr>
                <td colSpan={4} className="py-4 text-xs text-muted-foreground">
                  No customers found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {total > perPage && (
        <div className="mt-3 flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            Showing {start + 1} - {Math.min(start + perPage, total)} of {total}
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
              {[10, 25, 50, 100].map((s) => (
                <option key={s} value={s}>
                  {s}/page
                </option>
              ))}
            </select>

            <button
              className="px-2 py-1 text-xs border rounded"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
            >
              Prev
            </button>
            <div className="text-xs">
              {page}/{totalPages}
            </div>
            <button
              className="px-2 py-1 text-xs border rounded"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
            >
              Next
            </button>
          </div>
        </div>
      )}

      <div className="mt-2 text-xs text-muted-foreground">
        <strong>Note:</strong> Replace the GET with a server-side paginated endpoint that accepts
        <code className="mx-1">page</code>, <code className="mx-1">per_page</code> and optional <code className="mx-1">q</code>
        (query). Response expected: <code className="mx-1">{`{ items: [...], total: <number>, page: <number>, per_page: <number> }`}</code>.
      </div>
    </div>
  );
}
