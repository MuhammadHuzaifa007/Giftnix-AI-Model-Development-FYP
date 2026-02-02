// client/src/components/FraudForm.tsx
import React, { useState, ChangeEvent, FormEvent } from "react";
import axios from "axios";

const API_URL = (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) || "http://127.0.0.1:8000";

type BillingShipping = {
  name?: string;
  address?: string;
  city?: string;
  postal?: string;
  country?: string;
};

type AdminForm = {
  transaction_amount: number | string;
  quantity: number | string;
  customer_age: number | string;
  account_age_days: number | string;
  transaction_hour: number | string;
  transaction_date: string;
  payment_method: string;
  product_category: string;
  customer_location: string;
  device_used: string;
  billing?: BillingShipping;
  shipping?: BillingShipping;
  same_shipping?: boolean;
};

type PredictionResponse = {
  "Fraud Probability"?: number;
  "Predicted Class"?: number;
  [k: string]: any;
};

const PAYMENT_OPTIONS = [
  { label: "credit card", value: "credit card" },
  { label: "debit card", value: "debit card" },
  { label: "paypal", value: "paypal" },
] as const;

const CATEGORY_OPTIONS = [
  { label: "health & beauty", value: "health & beauty" },
  { label: "electronics", value: "electronics" },
  { label: "clothing", value: "clothing" },
  { label: "toys & games", value: "toys & games" },
  { label: "home & garden", value: "home & garden" },
  { label: "giftcard", value: "giftcard" },
] as const;

const DEVICE_OPTIONS = [
  { label: "mobile", value: "mobile" },
  { label: "desktop", value: "desktop" },
  { label: "tablet", value: "tablet" },
] as const;

export default function FraudForm() {
  const [formData, setFormData] = useState<AdminForm>({
    transaction_amount: "",
    quantity: "1",
    customer_age: "",
    account_age_days: "0",
    transaction_hour: new Date().getHours().toString(),
    transaction_date: new Date().toISOString().slice(0, 10),
    payment_method: "credit card",
    product_category: "electronics",
    customer_location: "",
    device_used: "mobile",
    billing: { name: "", address: "", city: "", postal: "", country: "" },
    shipping: { name: "", address: "", city: "", postal: "", country: "" },
    same_shipping: true,
  });

  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (name.includes(".")) {
      const [top, key] = name.split(".");
      setFormData((prev) => ({
        ...prev,
        [top]: {
          ...(prev as any)[top],
          [key]: value,
        },
      }));
      return;
    }

    setFormData((prev) => ({ ...(prev as any), [name]: type === "number" ? Number(value) : value }));
  };

  const handleCheckbox = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFormData((prev) => ({ ...(prev as any), [name]: checked }));
    if (name === "same_shipping" && checked) {
      setFormData((prev) => ({ ...(prev as any), shipping: { ...(prev.billing || {}) }, same_shipping: true }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    const transaction: Record<string, any> = {
      transaction_amount: Number(formData.transaction_amount) || 0,
      quantity: Math.max(1, Math.floor(Number(formData.quantity || 1))),
      customer_age: formData.customer_age === "" ? 0 : Number(formData.customer_age),
      account_age_days: Number(formData.account_age_days) || 0,
      transaction_hour: Number(formData.transaction_hour) || new Date().getHours(),
      transaction_date: formData.transaction_date || new Date().toISOString().slice(0, 10),
      payment_method: formData.payment_method,
      product_category: formData.product_category,
      customer_location: formData.customer_location,
      device_used: formData.device_used,
      billing: formData.billing ?? null,
      shipping: formData.same_shipping ? formData.billing : formData.shipping,
      same_shipping_as_billing: !!formData.same_shipping, // UI-only pretend feature
    };

    try {
      const resp = await axios.post<PredictionResponse>(`${API_URL}/predict`, { transaction });
      setResult(resp.data);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Prediction failed");
    } finally {
      setLoading(false);
    }
  };

  const showVal = (v: any) => {
    if (v === null || v === undefined || v === "") return "—";
    return v;
  };

  // Build heuristics: note shipping message now only shown when same_shipping === true
  const buildHeuristicExplanations = (): string[] => {
    const notes: string[] = [];
    const amt = Number(formData.transaction_amount || 0);
    const qty = Number(formData.quantity || 0);
    const acctAge = Number(formData.account_age_days || 0);
    const custAge = Number(formData.customer_age || 0);
    const hour = Number(formData.transaction_hour || 0);
    const prod = (formData.product_category || "").toLowerCase();
    const pay = (formData.payment_method || "").toLowerCase();
    const device = (formData.device_used || "").toLowerCase();

    if (amt > 1000) notes.push("Large transaction amount — consider manual review.");

    if (!Number.isNaN(acctAge)) {
      if (acctAge <= 1) notes.push("Account created very recently (≤1 day) — elevated fraud risk.");
      else if (acctAge <= 7) notes.push("New account (≤7 days) — higher-than-normal risk.");
      else if (acctAge <= 30) notes.push("Relatively young account (≤30 days) — moderate risk.");
      else if (acctAge >= 365) notes.push("Long-standing account (≥365 days) — typically lower fraud probability.");
    }

    if (!Number.isNaN(qty)) {
      if (qty >= 20) notes.push("Very high quantity — suspicious (bulk purchase / automated).");
      else if (qty >= 5) notes.push("High quantity for single order — review recommended.");
    }

    if (!Number.isNaN(custAge)) {
      if (custAge > 0 && custAge < 21) notes.push("Younger customer age (<21) — may correlate with higher fraud in some datasets.");
      else if (custAge >= 60) notes.push("Older customer age (≥60) — typically lower risk in many datasets.");
    }

    if (prod.includes("giftcard") || prod.includes("gift")) {
      notes.push("Gift cards frequently appear in fraud cases — consider manual review.");
    } else if (prod.includes("electronics")) {
      notes.push("High-value electronics can be targeted by fraud; check device and account signals.");
    }

    if (pay === "paypal") {
      notes.push("PayPal payments sometimes have stronger buyer protections — may reduce chargeback risk.");
    } else if (pay === "debit card") {
      notes.push("Debit cards have less fraud protection than credit cards in some regions; consider review.");
    }

    if (device === "mobile" && acctAge <= 7 && qty >= 5) {
      notes.push("Mobile + new account + high quantity — pattern often associated with automated fraud.");
    }
    if (!Number.isNaN(hour)) {
      if (hour >= 0 && hour <= 5) notes.push("Transaction during late-night hours (00:00–05:00) — increased fraud likelihood.");
    }

    // SHIPPING: now only add when same_shipping === true (silent when false)
    if (formData.same_shipping) {
      notes.push("Shipping same as billing — often legitimate but verify if other signals are present.");
    }

    if (amt > 0 && amt < 5) notes.push("Very small transaction amounts can be used to test stolen cards — watch for repeated attempts.");
    if (amt > 50000) notes.push("Extremely large transaction — likely to require manual approval.");

    return notes;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block mb-1 font-medium">Transaction Amount</label>
          <input type="number" name="transaction_amount" step="0.01" value={String(formData.transaction_amount)} onChange={handleChange} className="w-full border rounded p-2" required />
        </div>
        <div>
          <label className="block mb-1 font-medium">Quantity</label>
          <input type="number" name="quantity" value={String(formData.quantity)} onChange={handleChange} className="w-full border rounded p-2" required />
        </div>

        <div>
          <label className="block mb-1 font-medium">Customer Age</label>
          <input type="number" name="customer_age" value={String(formData.customer_age)} onChange={handleChange} className="w-full border rounded p-2" />
        </div>
        <div>
          <label className="block mb-1 font-medium">Account Age (days)</label>
          <input type="number" name="account_age_days" value={String(formData.account_age_days)} onChange={handleChange} className="w-full border rounded p-2" />
        </div>

        <div>
          <label className="block mb-1 font-medium">Transaction Hour (0-23)</label>
          <input type="number" name="transaction_hour" value={String(formData.transaction_hour)} onChange={handleChange} className="w-full border rounded p-2" />
        </div>
        <div>
          <label className="block mb-1 font-medium">Transaction Date</label>
          <input type="date" name="transaction_date" value={formData.transaction_date} onChange={handleChange} className="w-full border rounded p-2" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block mb-1 font-medium">Payment Method</label>
          <select name="payment_method" value={formData.payment_method} onChange={handleChange} className="w-full border rounded p-2">
            {PAYMENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label className="block mb-1 font-medium">Product Category</label>
          <select name="product_category" value={formData.product_category} onChange={handleChange} className="w-full border rounded p-2">
            {CATEGORY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label className="block mb-1 font-medium">Device Used</label>
          <select name="device_used" value={formData.device_used} onChange={handleChange} className="w-full border rounded p-2">
            {DEVICE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="block mb-1 font-medium">Customer Location</label>
        <input name="customer_location" value={formData.customer_location} onChange={handleChange} className="w-full border rounded p-2" />
      </div>

      <div className="mt-4 p-4 border rounded bg-gray-50">
        <h4 className="font-semibold mb-2">Billing</h4>
        <div className="grid grid-cols-2 gap-3">
          <input name="billing.name" value={formData.billing?.name || ""} onChange={handleChange} placeholder="Name" className="border p-2" />
          <input name="billing.address" value={formData.billing?.address || ""} onChange={handleChange} placeholder="Address" className="border p-2" />
          <input name="billing.city" value={formData.billing?.city || ""} onChange={handleChange} placeholder="City" className="border p-2" />
          <input name="billing.postal" value={formData.billing?.postal || ""} onChange={handleChange} placeholder="Postal" className="border p-2" />
          <input name="billing.country" value={formData.billing?.country || ""} onChange={handleChange} placeholder="Country" className="border p-2 col-span-2" />
        </div>

        <div className="mt-3 flex items-center gap-2">
          <input id="same_shipping" type="checkbox" name="same_shipping" checked={!!formData.same_shipping} onChange={handleCheckbox} />
          <label htmlFor="same_shipping">Shipping same as billing</label>
        </div>

        {!formData.same_shipping && (
          <>
            <h4 className="font-semibold mt-3 mb-2">Shipping</h4>
            <div className="grid grid-cols-2 gap-3">
              <input name="shipping.name" value={formData.shipping?.name || ""} onChange={handleChange} placeholder="Name" className="border p-2" />
              <input name="shipping.address" value={formData.shipping?.address || ""} onChange={handleChange} placeholder="Address" className="border p-2" />
              <input name="shipping.city" value={formData.shipping?.city || ""} onChange={handleChange} placeholder="City" className="border p-2" />
              <input name="shipping.postal" value={formData.shipping?.postal || ""} onChange={handleChange} placeholder="Postal" className="border p-2" />
              <input name="shipping.country" value={formData.shipping?.country || ""} onChange={handleChange} placeholder="Country" className="border p-2 col-span-2" />
            </div>
          </>
        )}
      </div>

      <button type="submit" disabled={loading} className="bg-blue-600 text-white px-4 py-2 rounded w-full">
        {loading ? "Predicting..." : "Predict Fraud"}
      </button>

      {error && <p className="text-red-600 mt-2">{error}</p>}

      {result && (
        <div className="mt-4 p-4 bg-gray-50 rounded border">
          <p><strong>Fraud Probability:</strong> {(Number(result["Fraud Probability"] || 0) * 100).toFixed(2)}%</p>
          <p><strong>Predicted Class:</strong> {Number(result["Predicted Class"]) === 1 ? "🚨 Fraud" : "✅ Legit"}</p>

          <div className="mt-4 grid grid-cols-2 gap-6">
            <div>
              <h5 className="font-semibold mb-2">Model — features used for prediction</h5>
              <div className="text-sm space-y-2 text-gray-700">
                <div><div className="text-xs text-gray-500">Transaction amount</div><div>{showVal(Number(formData.transaction_amount) || 0)}</div></div>
                <div><div className="text-xs text-gray-500">Quantity</div><div>{showVal(formData.quantity)}</div></div>
                <div><div className="text-xs text-gray-500">Customer age</div><div>{showVal(formData.customer_age)}</div></div>
                <div><div className="text-xs text-gray-500">Account age (days)</div><div>{showVal(formData.account_age_days)}</div></div>
                <div><div className="text-xs text-gray-500">Transaction hour</div><div>{showVal(formData.transaction_hour)}</div></div>
                <div><div className="text-xs text-gray-500">Transaction date</div><div>{showVal(formData.transaction_date)}</div></div>
                <div><div className="text-xs text-gray-500">Payment method</div><div>{showVal(formData.payment_method)}</div></div>
                <div><div className="text-xs text-gray-500">Product category</div><div>{showVal(formData.product_category)}</div></div>
                <div><div className="text-xs text-gray-500">Customer location</div><div>{showVal(formData.customer_location)}</div></div>
                <div><div className="text-xs text-gray-500">Device used</div><div>{showVal(formData.device_used)}</div></div>

                <div>
                  <div className="text-xs text-gray-500">same_shipping_as_billing </div>
                  <div>{formData.same_shipping ? "true" : "false"}</div>
                </div>
              </div>
            </div>

            <div>
              <h5 className="font-semibold mb-2"> Explanations </h5>
              <ul className="list-disc ml-6 text-sm text-gray-700 space-y-2">
                {buildHeuristicExplanations().map((note, idx) => (
                  <li key={`h-${idx}`}>{note}</li>
                ))}
              </ul>
            </div>
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer">Raw response</summary>
            <pre className="whitespace-pre-wrap">{JSON.stringify(result, null, 2)}</pre>
          </details>
        </div>
      )}
    </form>
  );
}
