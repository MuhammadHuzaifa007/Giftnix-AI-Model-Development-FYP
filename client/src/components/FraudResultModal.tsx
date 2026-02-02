// client/src/components/FraudResultModal.tsx
import React, { useMemo, useState } from "react";

type Prediction = { proba?: number; cls?: number; raw?: any; [k: string]: any };

type ModalData = {
  productName?: string;
  total_amount?: number;
  currency?: string;
  quantity?: number;
  prediction?: Prediction | null;
  userProfile?: any;
  threshold?: number;
  features?: Record<string, any> | undefined;
  billing?: any;
  shipping?: any;
  placed_at?: string;
  product?: { id?: string; name?: string; price?: number; currency?: string; category?: string };
  [k: string]: any;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onRequestReview: () => void;
  data: ModalData;
};

function toCandidateKeys(key: string) {
  return [
    key,
    key.toLowerCase(),
    key.replace(/\s+/g, "_"),
    key.replace(/\s+/g, ""),
    key.replace(/ /g, "_").toLowerCase(),
    key.replace(/ /g, "").toLowerCase(),
    key.replace(/-/g, "_").toLowerCase(),
  ];
}

export default function FraudResultModal({ open, onClose, onConfirm, onRequestReview, data }: Props) {
  const [confirming, setConfirming] = useState(false);

  // Try to find a prediction object in multiple places
  const predRaw: any = useMemo(() => {
    const p =
      data?.prediction ??
      (data as any)?.pred ??
      (data as any)?.fraud_report?.prediction ??
      (data as any)?.fraudReport?.prediction;
    if (!p || typeof p !== "object") return {};
    return p;
  }, [data]);

  // Normalize probability
  const proba: number | null = useMemo(() => {
    if (typeof predRaw.proba === "number") return predRaw.proba;
    if (typeof predRaw.probability === "number") return predRaw.probability;
    if (typeof predRaw["Fraud Probability"] === "number") return predRaw["Fraud Probability"];
    if (typeof predRaw["fraud_probability"] === "number") return predRaw["fraud_probability"];
    if (typeof predRaw["prob"] === "number") return predRaw["prob"];
    if (typeof predRaw["score"] === "number") return predRaw["score"];
    const maybe = predRaw.proba ?? predRaw.probability ?? predRaw.prob ?? predRaw.score;
    if (typeof maybe === "string" && !Number.isNaN(Number(maybe))) return Number(maybe);
    return null;
  }, [predRaw]);

  // Normalize class
  const cls: number | null = useMemo(() => {
    if (typeof predRaw.cls === "number") return predRaw.cls;
    if (typeof predRaw["Predicted Class"] === "number") return predRaw["Predicted Class"];
    if (typeof predRaw["predicted_class"] === "number") return predRaw["predicted_class"];
    if (typeof predRaw["class"] === "number") return predRaw["class"];
    const maybe = predRaw.cls ?? predRaw["Predicted Class"] ?? predRaw["predicted_class"] ?? predRaw["class"];
    if (typeof maybe === "string" && !Number.isNaN(Number(maybe))) return Number(maybe);
    return null;
  }, [predRaw]);

  const threshold = Number(data?.threshold ?? 0.8);
  const isHighRisk = proba !== null ? proba >= threshold : cls === 1;

  // Gather features: check common locations
  const features: Record<string, any> = useMemo(() => {
    // priority: data.features -> data.mapped_input -> predRaw.mapped_input -> predRaw.raw.mapped_input -> fraud_report.features
    return (
      data?.features ??
      (data as any)?.mapped_input ??
      predRaw?.mapped_input ??
      predRaw?.raw?.mapped_input ??
      (data as any)?.fraud_report?.mapped_input ??
      (data as any)?.fraud_report?.features ??
      {}
    );
  }, [data, predRaw]);

  if (!open) return null;

  function formatFeatureValue(key: string, value: any) {
    if (value === undefined || value === null || value === "") return "—";
    if (typeof value === "boolean") return value ? "true" : "false";
    if (typeof value === "number" && /amount/i.test(key)) {
      return `${data?.currency ?? data?.product?.currency ?? "USD"} ${Number(value).toFixed(2)}`;
    }
    if (typeof value === "number") return String(value);
    return String(value);
  }

  function showFeature(key: string) {
    const candidates = toCandidateKeys(key);

    // 1 - features object
    for (const c of candidates) {
      if (features && typeof features === "object" && c in features && features[c] !== undefined && features[c] !== null) {
        return formatFeatureValue(key, features[c]);
      }
    }

    // 2 - top-level data
    for (const c of candidates) {
      if ((data as any)[c] !== undefined && (data as any)[c] !== null) {
        return formatFeatureValue(key, (data as any)[c]);
      }
    }

    // 3 - nested user/billing/shipping
    for (const place of [data?.userProfile, data?.billing, data?.shipping]) {
      if (!place || typeof place !== "object") continue;
      for (const c of candidates) {
        if (c in place && place[c] !== undefined && place[c] !== null) {
          return formatFeatureValue(key, place[c]);
        }
      }
    }

    // 4 - common fallbacks
    if (/(amount|transaction amount)/i.test(key)) {
      if (data?.total_amount !== undefined && data.total_amount !== null) return formatFeatureValue(key, data.total_amount);
      if (data?.product?.price !== undefined && data.product.price !== null) return formatFeatureValue(key, data.product.price);
    }
    if (/customer location/i.test(key)) {
      return data?.userProfile?.profile?.country ?? data?.userProfile?.profile?.city ?? "—";
    }
    if (/account age/i.test(key)) {
      return data?.userProfile?.account_age_days ?? "—";
    }

    return "—";
  }

  function buildHeuristics() {
    const notes: string[] = [];
    const amtVal = Number(
      parseFloat(String(features["Transaction Amount"] ?? features["transaction_amount"] ?? data?.total_amount ?? data?.product?.price ?? 0)) ||
        0
    );
    const qtyVal = Number(features["Quantity"] ?? features["quantity"] ?? data?.quantity ?? 0);
    const acctAgeVal = Number(features["Account Age Days"] ?? features["account_age_days"] ?? data?.userProfile?.account_age_days ?? 0);
    const custAgeVal = Number(features["Customer Age"] ?? features["customer_age"] ?? 0);
    const hourVal = Number(features["Transaction Hour"] ?? features["transaction_hour"] ?? new Date().getHours());
    const prod = String((features["Product Category"] ?? features["product_category"] ?? data?.product?.category ?? "")).toLowerCase();
    const pay = String((features["Payment Method"] ?? features["payment_method"] ?? "")).toLowerCase();
    const device = String((features["Device Used"] ?? features["device_used"] ?? "")).toLowerCase();
    const sameShipping = Boolean(features["same_shipping_as_billing"] ?? features["same_shipping"] ?? false);

    if (amtVal > 1000) notes.push("Large transaction amount — consider manual review.");
    if (amtVal > 0 && amtVal < 5) notes.push("Very small transaction amounts can be used to test stolen cards — watch for repeated attempts.");
    if (amtVal > 50000) notes.push("Extremely large transaction — likely to require manual approval.");

    if (!Number.isNaN(acctAgeVal)) {
      if (acctAgeVal <= 1) notes.push("Account created very recently (≤1 day) — elevated fraud risk.");
      else if (acctAgeVal <= 7) notes.push("New account (≤7 days) — higher-than-normal risk.");
      else if (acctAgeVal <= 30) notes.push("Relatively young account (≤30 days) — moderate risk.");
      else if (acctAgeVal >= 365) notes.push("Long-standing account (≥365 days) — typically lower fraud probability.");
    }

    if (!Number.isNaN(qtyVal)) {
      if (qtyVal >= 20) notes.push("Very high quantity — suspicious (bulk purchase / automated).");
      else if (qtyVal >= 5) notes.push("High quantity for single order — review recommended.");
    }

    if (!Number.isNaN(custAgeVal)) {
      if (custAgeVal > 0 && custAgeVal < 21) notes.push("Younger customer age (<21) — may correlate with higher fraud in some datasets.");
      else if (custAgeVal >= 60) notes.push("Older customer age (≥60) — typically lower risk in many datasets.");
    }

    if (prod.includes("giftcard") || prod.includes("gift")) notes.push("Gift cards frequently appear in fraud cases — consider manual review.");
    else if (prod.includes("electronics")) notes.push("High-value electronics can be targeted by fraud; check device and account signals.");

    if (pay === "paypal") notes.push("PayPal payments sometimes have stronger buyer protections — may reduce chargeback risk.");
    else if (pay === "debit card") notes.push("Debit cards have less fraud protection than credit cards in some regions; consider review.");

    if (device === "mobile" && acctAgeVal <= 7 && qtyVal >= 5) notes.push("Mobile + new account + high quantity — pattern often associated with automated fraud.");
    if (!Number.isNaN(hourVal) && hourVal >= 0 && hourVal <= 5) notes.push("Transaction during late-night hours (00:00–05:00) — increased fraud likelihood.");

    if (sameShipping) notes.push("Shipping same as billing — often legitimate but verify if other signals are present.");

    return notes;
  }

  const heuristics = buildHeuristics();

  async function handleConfirm() {
    try {
      setConfirming(true);
      await Promise.resolve(onConfirm());
    } finally {
      setConfirming(false);
    }
  }

  const displayProductName = data?.productName ?? data?.product?.name ?? "—";
  const displayQuantity = data?.quantity ?? 1;
  const displayAmount = data?.total_amount ?? data?.product?.price ?? 0;
  const displayCurrency = data?.currency ?? data?.product?.currency ?? "USD";
  const displayAccountAge = data?.userProfile?.account_age_days ?? "—";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-3xl rounded-lg bg-white p-6 shadow-xl">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className={`text-2xl font-bold ${isHighRisk ? "text-red-600" : "text-green-600"}`}>
              {isHighRisk ? "⚠️ Transaction Denied (High Risk)" : "✅ Transaction Approved"}
            </h2>
            <p className="text-sm text-gray-600">
              {isHighRisk ? "Our fraud model marked this purchase as high risk." : "Model indicates low fraud risk. You can proceed to place the order."}
            </p>
          </div>

          <div className="text-right">
            <p className="text-sm text-gray-500">Fraud score</p>
            <p className="text-2xl font-bold">{proba !== null ? `${Math.round(proba * 100)}%` : "—"}</p>
            <p className="text-xs text-gray-400">Threshold {Math.round(threshold * 100)}%</p>
          </div>
        </div>

        <hr />

        <div className="grid grid-cols-2 gap-6 py-6">
          <div>
            <p className="text-sm text-gray-500">Product</p>
            <p className="font-semibold">{displayProductName}</p>

            <p className="mt-4 text-sm text-gray-500">Quantity</p>
            <p className="font-semibold">{displayQuantity}</p>

            <p className="mt-4 text-sm text-gray-500">Country</p>
            <p className="font-semibold">{showFeature("Customer Location")}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Amount</p>
            <p className="font-semibold">
              {displayCurrency} {Number(displayAmount ?? 0).toFixed(2)}
            </p>

            <p className="mt-4 text-sm text-gray-500">Account age</p>
            <p className="font-semibold">{displayAccountAge} days</p>

            <p className="mt-4 text-sm text-gray-500">Device</p>
            <p className="font-semibold">{showFeature("Device Used")}</p>
          </div>
        </div>

        <div className="mt-2">
          <h3 className="font-semibold">Features used for prediction</h3>

          <div className="grid grid-cols-2 gap-6 mt-4 text-sm text-gray-700">
            <div>
              <p className="text-xs text-gray-500">Transaction amount</p>
              <p className="font-semibold">{showFeature("Transaction Amount")}</p>

              <p className="mt-3 text-xs text-gray-500">Quantity</p>
              <p className="font-semibold">{showFeature("Quantity")}</p>

              <p className="mt-3 text-xs text-gray-500">Customer age</p>
              <p className="font-semibold">{showFeature("Customer Age")}</p>

              <p className="mt-3 text-xs text-gray-500">Transaction hour</p>
              <p className="font-semibold">{showFeature("Transaction Hour")}</p>

              <p className="mt-3 text-xs text-gray-500">Payment method</p>
              <p className="font-semibold">{showFeature("Payment Method")}</p>

              <p className="mt-3 text-xs text-gray-500">Customer location</p>
              <p className="font-semibold">{showFeature("Customer Location")}</p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Account age (days)</p>
              <p className="font-semibold">{showFeature("Account Age Days")}</p>

              <p className="mt-3 text-xs text-gray-500">Transaction date</p>
              <p className="font-semibold">{showFeature("Transaction Date")}</p>

              <p className="mt-3 text-xs text-gray-500">Product category</p>
              <p className="font-semibold">{showFeature("Product Category")}</p>

              <p className="mt-3 text-xs text-gray-500">Device used</p>
              <p className="font-semibold">{showFeature("Device Used")}</p>

              <p className="mt-3 text-xs text-gray-500">Same shipping as billing</p>
              <p className="font-semibold">{String(Boolean(features["same_shipping_as_billing"] ?? features["same_shipping"] ?? false))}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 bg-gray-50 p-4 rounded">
          {isHighRisk ? (
            <ul className="list-disc pl-5 text-sm text-gray-800">
              <li>Contact support if this is a legitimate purchase.</li>
              <li>Request manual review so our team can verify the order.</li>
              <li>Use a different payment method or lower quantity.</li>
            </ul>
          ) : (
            <p className="text-sm text-gray-800">
              This purchase appears low risk. Click <strong>Confirm &amp; Place Order</strong> to finalize the transaction.
            </p>
          )}
        </div>

        <div className="mt-6">
          <h4 className="font-semibold mb-2">Explanations</h4>
          {heuristics.length > 0 ? (
            <ul className="list-disc pl-6 text-sm text-gray-700 space-y-2">
              {heuristics.map((h, idx) => (
                <li key={`h-${idx}`}>{h}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">No heuristic concerns detected.</p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="border px-4 py-2 rounded">
            Close
          </button>

          {isHighRisk ? (
            <>
              <button onClick={onRequestReview} className="bg-amber-400 text-white px-4 py-2 rounded">
                Request Manual Review
              </button>
              <button onClick={() => onClose()} className="bg-red-500 text-white px-4 py-2 rounded">
                Cancel Purchase
              </button>
            </>
          ) : (
            <button onClick={handleConfirm} disabled={confirming} className="bg-blue-600 disabled:opacity-60 text-white px-4 py-2 rounded">
              {confirming ? "Placing..." : "Confirm &amp; Place Order"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
