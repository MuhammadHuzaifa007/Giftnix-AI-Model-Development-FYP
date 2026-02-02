// client/src/components/OrdersLists.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import FraudResultModal from "./FraudResultModal";

const API_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://127.0.0.1:8000";

type Prediction = { proba?: number; cls?: number; raw?: any; [k: string]: any };

type Order = {
  id: string;
  productId?: string;
  productName?: string;
  unit_price?: number;
  quantity?: number;
  total_amount?: number;
  currency?: string;
  user_id?: string;
  user?: any;
  placed_at?: string;
  created_at?: string;
  billing?: any;
  shipping?: any;
  card_last4?: string;
  prediction?: Prediction | null;
  admin_flagged?: boolean;
  fraud_report?: any;
  features?: any;
  customer_age?: number;
  account_age_days?: number;
  [k: string]: any;
};

export default function OrdersList({
  perPage = 20,
  refreshKey,
  userId,
}: {
  perPage?: number;
  refreshKey?: number | string;
  userId?: string | null; // when provided, fetch only that user's orders
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [fraudModalOpen, setFraudModalOpen] = useState(false);
  const [fraudModalData, setFraudModalData] = useState<any>(null);

  useEffect(() => {
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, perPage, refreshKey, userId]);

  async function fetchOrders(opts?: { page?: number }) {
    setLoading(true);
    setError(null);
    try {
      const p = opts?.page ?? page;
      const params: Record<string, any> = { limit: perPage };

      // choose endpoint: user-specific or admin recent-orders
      const url = userId
        ? `${API_URL}/admin/customers/${userId}/orders`
        : `${API_URL}/admin/recent-orders`;

      console.log("[OrdersList] fetching orders", { API_URL, url, page: p, perPage, refreshKey, userId });
      const resp = await axios.get(url, {
        params,
        timeout: 5000,
      });

      console.log("[OrdersList] response", resp?.data);
      const data = resp.data ?? {};
      let items: Order[] = [];
      let totalCount = 0;

      // endpoints may return either array or { items, count }
      if (Array.isArray(data)) {
        items = data as Order[];
        totalCount = items.length;
      } else {
        items = Array.isArray(data.items) ? (data.items as Order[]) : Array.isArray(data.data) ? (data.data as Order[]) : [];
        totalCount = Number(data.count ?? items.length ?? 0);
      }

      const normalized = items.map(normalizeOrder);
      setOrders(normalized);

      const pages = Math.max(1, Math.ceil((totalCount || normalized.length) / perPage));
      setTotalPages(pages);
      setPage(p);
    } catch (err: any) {
      console.error("Orders fetch failed", err);
      setError(err?.response?.data?.message || err?.message || "Failed to load orders");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  function normalizeOrder(o: any): Order {
    // Find prediction object from various locations
    const predRaw = o.prediction || o.pred || (o.fraud_report && o.fraud_report.prediction) || {};
    const proba =
      typeof predRaw.proba === "number"
        ? predRaw.proba
        : typeof predRaw["Fraud Probability"] === "number"
        ? predRaw["Fraud Probability"]
        : typeof predRaw["fraud_probability"] === "number"
        ? predRaw["fraud_probability"]
        : null;
    const cls =
      typeof predRaw.cls === "number"
        ? predRaw.cls
        : typeof predRaw["Predicted Class"] === "number"
        ? predRaw["Predicted Class"]
        : null;

    // Try to pick features from common spots (features, mapped_input, prediction.raw.mapped_input)
    const featuresFrom =
      o.features ??
      (o.fraud_report && o.fraud_report.features) ??
      (predRaw && (predRaw.mapped_input ?? predRaw.raw?.mapped_input)) ??
      (o.fraud_report && o.fraud_report.prediction && (o.fraud_report.prediction.mapped_input ?? o.fraud_report.prediction.raw?.mapped_input)) ??
      (o.prediction && (o.prediction.mapped_input ?? o.prediction.raw?.mapped_input)) ??
      {};

    const normalized: Order = {
      ...o,
      prediction: {
        ...(typeof predRaw === "object" ? predRaw : {}),
        ...(proba !== null ? { proba } : {}),
        ...(cls !== null ? { cls } : {}),
      },
      features: featuresFrom,
    };

    if (!normalized.total_amount && normalized.unit_price && normalized.quantity) {
      normalized.total_amount = Number(normalized.unit_price) * Number(normalized.quantity);
    }
    if (!normalized.placed_at && normalized.created_at) normalized.placed_at = normalized.created_at;
    return normalized;
  }

  function toggleExpand(id: string) {
    setExpanded((s) => ({ ...s, [id]: !s[id] }));
  }

  function prettyAddress(a: any) {
    if (!a) return "—";
    const lines: string[] = [];
    if (a.fullName || a.name) lines.push(a.fullName ?? a.name);
    if (a.address1 || a.address) lines.push(a.address1 ?? a.address);
    const line2 = [a.city, a.postal].filter(Boolean).join(" ");
    if (line2) lines.push(line2);
    if (a.country) lines.push(a.country);
    return lines.length ? lines.join("\n") : JSON.stringify(a, null, 2);
  }

  function formatAddressPreview(a: any) {
    if (!a) return "—";
    const parts: string[] = [];
    if (a.fullName || a.name) parts.push(a.fullName ?? a.name);
    if (a.address1 || a.address) parts.push(a.address1 ?? a.address);
    if (a.city) parts.push(a.city);
    if (a.postal) parts.push(a.postal);
    if (a.country) parts.push(a.country);
    return parts.join(", ");
  }

  async function handleFlag(orderId: string, flag: boolean) {
    try {
      await axios.post(`${API_URL}/admin/orders/${orderId}/flag`, { flagged: flag });
      await fetchOrders({ page });
    } catch (err) {
      console.error("Flag action failed", err);
      alert("Flag action failed");
    }
  }

  async function handleRequestManualReview(orderId: string) {
    try {
      const adminUrl = `${API_URL}/admin/orders/${orderId}/manual_review`;
      const publicUrl = `${API_URL}/orders/${orderId}/manual_review`;

      await axios.post(adminUrl).catch(async (e) => {
        if (e.response && e.response.status === 404) {
          return axios.post(publicUrl);
        }
        throw e;
      });
      alert("Manual review requested");
      await fetchOrders({ page });
    } catch (err) {
      console.error("manual review failed", err);
      alert("Request failed (backend may not implement manual_review endpoint)");
    }
  }

  function openFraudModalForOrder(o: Order) {
    // Prefer a saved fraud_report if available; otherwise assemble from existing order fields
    const fr =
      o.fraud_report ??
      ({
        prediction: o.prediction ?? null,
        features: o.features ?? {},
        billing: o.billing ?? {},
        shipping: o.shipping ?? {},
        placed_at: o.placed_at ?? new Date().toISOString(),
        product: { id: o.productId, name: o.productName, price: o.unit_price, currency: o.currency, category: o.product_category ?? undefined },
      } as any);

    // Pull prediction object from multiple places
    const predCandidate =
      fr.prediction ??
      o.prediction ??
      (o.fraud_report && o.fraud_report.prediction) ??
      (o.pred && o.pred) ??
      null;

    // Consolidate features from many locations (mapped_input can live in many places)
    const featuresFrom = {
      // priority order: fraud_report.features -> o.features -> prediction.mapped_input -> prediction.raw.mapped_input -> fraud_report.prediction.mapped_input
      ...(fr.features || {}),
      ...(o.features || {}),
      ...((predCandidate && (predCandidate.mapped_input || predCandidate.raw?.mapped_input)) || {}),
      ...((o.fraud_report && (o.fraud_report.mapped_input || o.fraud_report.features)) || {}),
    };

    // Build userProfile for modal (include profile.customer_age and account_age_days if present)
    const userProfile =
      o.user ??
      (o.user_id
        ? {
            id: o.user_id,
            name: o.billing?.fullName ?? "—",
            profile: {
              customer_age: o.customer_age ?? o.user?.profile?.customer_age ?? (o.billing?.customer_age ?? undefined),
            },
            account_age_days: o.account_age_days ?? o.user?.account_age_days ?? o.account_age_days ?? undefined,
          }
        : { id: null, name: o.billing?.fullName ?? "—", profile: {}, account_age_days: o.account_age_days ?? undefined });

    // If userProfile.profile customer_age is still missing, try to pick it from featuresFrom/mapped_input
    if ((!userProfile.profile || userProfile.profile.customer_age === undefined) && featuresFrom) {
      userProfile.profile = userProfile.profile || {};
      userProfile.profile.customer_age =
        featuresFrom["Customer Age"] ??
        featuresFrom["customer_age"] ??
        featuresFrom["customerAge"] ??
        o.customer_age ??
        userProfile.profile.customer_age ??
        undefined;
    }
    if (userProfile.account_age_days === undefined) {
      userProfile.account_age_days =
        featuresFrom["Account Age Days"] ?? featuresFrom["account_age_days"] ?? o.account_age_days ?? userProfile.account_age_days ?? undefined;
    }

    const modalData = {
      productName: fr.product?.name ?? o.productName ?? "—",
      total_amount: o.total_amount ?? o.unit_price ?? 0,
      currency: o.currency ?? "USD",
      quantity: o.quantity ?? 1,
      prediction: predCandidate ?? o.prediction ?? null,
      userProfile,
      threshold: 0.8,
      features: featuresFrom ?? {},
      billing: fr.billing ?? o.billing ?? {},
      shipping: fr.shipping ?? o.shipping ?? {},
      placed_at: fr.placed_at ?? o.placed_at,
      product: fr.product ?? { id: o.productId, name: o.productName, price: o.unit_price, currency: o.currency },
    };

    setFraudModalData(modalData);
    setFraudModalOpen(true);
  }

  const renderRow = (o: Order) => {
    const proba = o.prediction?.proba ?? null;
    const cls = o.prediction?.cls ?? null;
    const isHigh = typeof proba === "number" ? proba >= 0.8 : cls === 1;

    return (
      <div key={o.id} className="border rounded mb-3 bg-white">
        <div className="flex items-start justify-between p-4">
          <div className="flex-1 pr-4">
            <div className="text-sm font-semibold">{o.productName ?? "—"}</div>

            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
              <div className="font-mono break-words max-w-xs">{o.id}</div>
              <div>•</div>
              <div>{o.user?.username ?? o.user_id ?? "guest"}</div>
              <div>•</div>
              <div>{o.placed_at ? new Date(o.placed_at).toLocaleString() : "—"}</div>
            </div>

            <div className="text-xs mt-2">
              <div>
                <strong>Billing</strong>
              </div>
              <div className="truncate">{formatAddressPreview(o.billing)}</div>
              <div className="mt-2">
                <strong>Shipping</strong>
              </div>
              <div className="truncate">{formatAddressPreview(o.shipping)}</div>
            </div>

            <div className="mt-2 text-xs">
              <span className={`font-medium ${isHigh ? "text-rose-600" : "text-emerald-600"}`}>
                {typeof proba === "number" ? `${Math.round(proba * 100)}%` : `class ${cls ?? "—"}`}
              </span>
              {isHigh && <span className="ml-2 text-xs text-rose-600">High risk</span>}
            </div>
          </div>

          <div className="w-48 text-right">
            <div className="text-lg font-bold">
              {o.currency ? `${o.currency} ` : "$"}
              {Number(o.total_amount ?? 0).toLocaleString()}
            </div>
            <div className="text-xs text-muted-foreground mt-2">{o.quantity ?? 1} qty</div>

            <div className="flex justify-end gap-2 mt-3">
              {!o.admin_flagged ? (
                <Button size="sm" variant="destructive" onClick={() => handleFlag(String(o.id), true)}>
                  Flag
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => handleFlag(String(o.id), false)}>
                  Unflag
                </Button>
              )}

              <Button size="sm" variant="ghost" onClick={() => handleRequestManualReview(String(o.id))}>
                Request Review
              </Button>

              <Button size="sm" variant="outline" onClick={() => openFraudModalForOrder(o)}>
                View Fraud
              </Button>

              <button aria-label="expand" className="ml-2 p-2 rounded hover:bg-slate-50" onClick={() => toggleExpand(String(o.id))}>
                {expanded[o.id] ? <ChevronUp /> : <ChevronDown />}
              </button>
            </div>
          </div>
        </div>

        {expanded[o.id] && (
          <div className="p-4 border-t bg-slate-50">
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <h4 className="text-sm font-semibold mb-1">Order details</h4>
                <div className="text-xs">
                  <div>Product ID: {o.productId ?? "—"}</div>
                  <div>Unit price: {o.unit_price ?? "—"}</div>
                  <div>Quantity: {o.quantity ?? "—"}</div>
                  <div>Total: {(o.total_amount ?? 0).toLocaleString()}</div>
                  <div>Card last4: {o.card_last4 ?? "—"}</div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-1">Customer & Addresses</h4>
                <div className="text-xs">
                  <div>Name: {o.user?.name ?? o.billing?.fullName ?? "—"}</div>
                  <div>Email: {o.user?.email ?? o.billing?.email ?? "—"}</div>
                </div>

                <div className="mt-3">
                  <h5 className="text-sm font-semibold">Billing address</h5>
                  <pre className="text-xs p-2 bg-white rounded overflow-auto">{prettyAddress(o.billing)}</pre>
                </div>

                <div className="mt-3">
                  <h5 className="text-sm font-semibold">Shipping address</h5>
                  <pre className="text-xs p-2 bg-white rounded overflow-auto">{prettyAddress(o.shipping)}</pre>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-1">Prediction & meta</h4>
                <div className="text-xs">
                  <div>Probability: {o.prediction?.proba !== undefined ? `${Math.round((o.prediction.proba ?? 0) * 100)}%` : "—"}</div>
                  <div>Class: {o.prediction?.cls ?? "—"}</div>
                  <div>Placed: {o.placed_at ? new Date(o.placed_at).toLocaleString() : "—"}</div>
                </div>

                {o.fraud_report && (
                  <div className="mt-3">
                    <h5 className="text-sm font-semibold">Saved fraud report</h5>
                    <div className="text-xs bg-white p-2 rounded overflow-auto" style={{ maxHeight: 160 }}>
                      <pre>{JSON.stringify(o.fraud_report, null, 2)}</pre>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <details className="mt-3">
              <summary className="text-xs cursor-pointer">View raw order JSON</summary>
              <pre className="text-xs bg-white p-2 mt-2 rounded overflow-auto" style={{ maxHeight: 300 }}>
                {JSON.stringify(o, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </div>
    );
  };

  return (
    <Card>
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            <h3 className="text-lg font-semibold">{userId ? "My Purchases" : "Orders (all)"}</h3>
          </div>

          <div className="flex items-center gap-2">
            <input className="px-2 py-1 border rounded text-sm" placeholder="search product, user..." onChange={() => {}} />
            <input className="px-2 py-1 border rounded w-20 text-sm" placeholder="min prob" onChange={() => {}} />
            <Button size="sm" onClick={() => fetchOrders({ page: 1 })}>Refresh</Button>
          </div>
        </div>

        {loading && <div className="text-sm text-muted-foreground mb-2">Loading...</div>}
        {error && <div className="text-sm text-red-600 mb-2">{error}</div>}

        <div className="mt-2">{orders.length === 0 && !loading ? <div className="text-sm text-muted-foreground">No orders found</div> : orders.map(renderRow)}</div>

        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-muted-foreground">Page {page} / {totalPages}</div>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                if (page > 1) {
                  setPage((p) => Math.max(1, p - 1));
                  fetchOrders({ page: page - 1 });
                }
              }}
              disabled={page <= 1}
            >
              Prev
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setPage((p) => p + 1);
                fetchOrders({ page: page + 1 });
              }}
              disabled={page >= totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>

      <FraudResultModal
        open={fraudModalOpen}
        onClose={() => { setFraudModalOpen(false); setFraudModalData(null); }}
        onConfirm={() => { setFraudModalOpen(false); }}
        onRequestReview={async () => { alert("Manual review requested (admin action)"); setFraudModalOpen(false); }}
        data={fraudModalData ?? {}}
      />
    </Card>
  );
}
