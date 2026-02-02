// client/src/lib/predict.ts
export type TxFeatures = {
  transaction_amount: number;
  quantity: number;
  customer_age?: number;
  account_age_days?: number;
  transaction_hour?: number;
  transaction_date?: string; // YYYY-MM-DD
  payment_method?: string;
  product_category?: string;
  customer_location?: string;
  device_used?: string;
};

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

function normalizeString(s?: string) {
  if (!s && s !== "") return s;
  return String(s ?? "").trim().toLowerCase();
}

/**
 * predictTransaction
 * - Normalizes features to consistent types
 * - Sends { transaction: { ... } } to backend /predict
 * - Parses multiple possible response shapes and returns stable object
 */
export async function predictTransaction(features: TxFeatures) {
  const payload: any = {
    transaction_amount: Number(features.transaction_amount || 0),
    quantity: Math.max(1, Math.floor(Number(features.quantity || 1))),
    customer_age:
      features.customer_age === undefined ? undefined : Number(features.customer_age),
    account_age_days: Number(features.account_age_days || 0),
    transaction_hour:
      features.transaction_hour === undefined ? new Date().getHours() : Number(features.transaction_hour),
    transaction_date: features.transaction_date ?? new Date().toISOString().slice(0, 10),
    payment_method: normalizeString(features.payment_method) ?? "credit card",
    product_category: normalizeString(features.product_category) ?? "unknown",
    customer_location: normalizeString(features.customer_location) ?? "unknown",
    device_used: normalizeString(features.device_used) ?? "web",
  };

  // some small canonicalization maps (tweak if your model has different labels)
  const PAYMENT_MAP: Record<string, string> = {
    "credit card": "credit card",
    "debit card": "debit card",
    card: "credit card",
    paypal: "paypal",
  };
  const CATEGORY_MAP: Record<string, string> = {
    "health & beauty": "health & beauty",
    "home & garden": "home & garden",
    "toys & games": "toys & games",
    electronics: "electronics",
    clothing: "clothing",
    giftcard: "giftcard",
  };

  payload.payment_method = PAYMENT_MAP[payload.payment_method] ?? payload.payment_method;
  payload.product_category = CATEGORY_MAP[payload.product_category] ?? payload.product_category;

  console.groupCollapsed("predictTransaction -> sending payload");
  console.log("payload:", payload);
  console.groupEnd();

  const res = await fetch(`${API}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transaction: payload }),
  });

  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    parsed = { raw: text };
  }

  // Normalize the likely response shapes into { proba, cls }
  let proba: number | undefined = undefined;
  let cls: number | undefined = undefined;

  // common keys
  if (parsed == null) {
    parsed = { raw: text };
  }

  // direct fields
  if (typeof parsed["Fraud Probability"] === "number") proba = parsed["Fraud Probability"];
  if (typeof parsed.fraud_proba === "number") proba = parsed.fraud_proba;
  if (typeof parsed.proba === "number") proba = parsed.proba;
  if (typeof parsed.probability === "number") proba = parsed.probability;

  // Predicted class
  if (typeof parsed["Predicted Class"] === "number") cls = parsed["Predicted Class"];
  if (typeof parsed.predicted_class === "number") cls = parsed.predicted_class;
  if (typeof parsed.cls === "number") cls = parsed.cls;
  if (typeof parsed.predicted === "number") cls = parsed.predicted;

  // If not found, try to extract from nested "data" or "result"
  if ((proba === undefined || cls === undefined) && parsed.data) {
    const d = parsed.data;
    if (typeof d["Fraud Probability"] === "number") proba = d["Fraud Probability"];
    if (typeof d.proba === "number") proba = d.proba;
    if (typeof d["Predicted Class"] === "number") cls = d["Predicted Class"];
    if (typeof d.cls === "number") cls = d.cls;
  }

  // ensure numeric types and fallbacks
  if (proba !== undefined) proba = Number(proba);
  if (cls !== undefined) cls = Number(cls);

  // As a last resort: if parsed contains any numeric in [0,1] assume it's proba
  if (proba === undefined) {
    for (const v of Object.values(parsed)) {
      if (typeof v === "number" && v >= 0 && v <= 1) {
        proba = Number(v);
        break;
      }
    }
  }

  // Fallback: if still undefined, set 0
  if (proba === undefined) proba = 0;
  if (cls === undefined) cls = proba >= 0.5 ? 1 : 0;

  console.groupCollapsed("predictTransaction <- response");
  console.log("status:", res.status);
  console.log("raw:", parsed);
  console.log("mapped:", { proba, cls });
  console.groupEnd();

  return { ok: res.ok, status: res.status, data: parsed, proba, cls };
}
