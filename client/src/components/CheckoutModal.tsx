// client/src/components/CheckoutModal.tsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import FraudResultModal from "./FraudResultModal";
import { predictTransaction, TxFeatures } from "@/lib/predict";

type Address = {
  fullName: string;
  address1: string;
  city: string;
  postal: string;
  country: string;
};

interface ProductProp {
  id: string;
  name: string;
  price?: number;
  amount?: number;
  currency?: string;
  category?: string;
}

interface UserProfile {
  id?: string;
  name?: string;
  account_age_days?: number;
  profile?: {
    customer_age?: number;
    payment_method?: string;
    device_used?: string;
    country?: string;
    city?: string;
  };
}

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  product: ProductProp;
  userProfile: UserProfile;
  onOrderSuccess?: (order: any) => void;
}

const API_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://127.0.0.1:8000";

const FRAUD_THRESHOLD = 0.84; // threshold used for UI decisions

const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  onClose,
  product,
  userProfile,
  onOrderSuccess,
}) => {
  const unitPrice = useMemo(() => Number(product.price ?? product.amount ?? 0), [product]);
  const currency = product.currency ?? "USD";

  const [quantity, setQuantity] = useState("1");
  const [billing, setBilling] = useState<Address>({
    fullName: userProfile?.name ?? "",
    address1: "",
    city: userProfile?.profile?.city ?? "",
    postal: "",
    country: userProfile?.profile?.country ?? "Pakistan",
  });

  const [shippingSame, setShippingSame] = useState(true);
  const [shipping, setShipping] = useState<Address>({ ...billing });

  useEffect(() => {
    if (shippingSame) setShipping({ ...billing });
  }, [shippingSame, billing]);

  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [cardHolder, setCardHolder] = useState(userProfile?.name ?? "");
  const [paymentMethod, setPaymentMethod] = useState<string>(
    userProfile?.profile?.payment_method ?? "credit card"
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const qty = useMemo(() => Math.max(1, Math.floor(Number(quantity) || 1)), [quantity]);
  const total = useMemo(() => unitPrice * qty, [unitPrice, qty]);

  const customerAge = userProfile?.profile?.customer_age ?? undefined;

  // FRAUD RESULT MODAL STATE
  const [fraudModalOpen, setFraudModalOpen] = useState(false);
  const [prediction, setPrediction] = useState<{ proba?: number; cls?: number; raw?: any } | null>(null);
  const [pendingOrder, setPendingOrder] = useState<any>(null);
  const [featuresForModal, setFeaturesForModal] = useState<Record<string, any> | undefined>(undefined);

  function luhnCheck(num: string) {
    const s = num.replace(/\D/g, "");
    if (s.length < 13 || s.length > 19) return false;
    let sum = 0,
      dbl = false;
    for (let i = s.length - 1; i >= 0; i--) {
      let d = +s[i];
      if (dbl) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!billing.fullName) e.billing = "Billing full name required";
    if (!billing.address1) e.billing = "Billing address required";
    if (!billing.city) e.billing = "Billing city required";
    if (!billing.country) e.billing = "Billing country required";
    if (!cardNumber.trim() || !luhnCheck(cardNumber)) e.cardNumber = "Invalid card number";
    if (!/^\d{2}\/\d{2}$/.test(expiry)) e.expiry = "Use MM/YY";
    if (!/^\d{3,4}$/.test(cvv)) e.cvv = "Invalid CVV";

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // Map frontend features to model column names (for modal display & server compat)
  function toModelFeatureMap(f: TxFeatures, sameShippingFlag: boolean) {
    return {
      transaction_amount: f.transaction_amount,
      quantity: f.quantity,
      customer_age: f.customer_age ?? "",
      account_age_days: f.account_age_days ?? 0,
      transaction_hour: f.transaction_hour ?? new Date().getHours(),
      transaction_date: f.transaction_date ?? new Date().toISOString().slice(0, 10),
      payment_method: f.payment_method ?? "credit card",
      product_category: f.product_category ?? product.category ?? "giftcard",
      customer_location: f.customer_location ?? billing.country ?? "unknown",
      device_used: f.device_used ?? "web",
      // pretend feature (UI-only)
      same_shipping_as_billing: sameShippingFlag,
    };
  }

  async function handleCheckAndOpenFraudModal() {
    if (!validate()) return;

    setLoading(true);

    const features: TxFeatures = {
      transaction_amount: Number(total),
      quantity: qty,
      customer_age: customerAge ?? undefined,
      account_age_days: userProfile.account_age_days ?? 0,
      transaction_hour: new Date().getHours(),
      transaction_date: new Date().toISOString().slice(0, 10),
      payment_method: paymentMethod,
      product_category: product.category ?? "giftcard",
      customer_location: userProfile.profile?.country ?? billing.country,
      device_used: userProfile.profile?.device_used ?? "web",
    };

    try {
      const res = await predictTransaction(features);
      const proba = Number(res.proba ?? 0);
      const cls = Number(res.cls ?? (proba >= FRAUD_THRESHOLD ? 1 : 0));

      setPrediction({ proba, cls, raw: res.data ?? res });
      setFeaturesForModal(toModelFeatureMap(features, shippingSame));
    } catch (err) {
      console.warn("Prediction error", err);
      setPrediction({ proba: 0, cls: 0, raw: null });
      setFeaturesForModal(toModelFeatureMap(features, shippingSame));
    } finally {
      const order = {
        productId: product.id,
        productName: product.name,
        unit_price: unitPrice,
        quantity: qty,
        total_amount: total,
        currency,
        customer_age: customerAge,
        account_age_days: userProfile.account_age_days ?? 0,
        billing,
        shipping: shippingSame ? billing : shipping,
        card_last4: cardNumber.replace(/\D/g, "").slice(-4),
        // prediction will be attached on confirm (keeps flow consistent)
        prediction: null,
        features: toModelFeatureMap(
          {
            transaction_amount: total,
            quantity: qty,
            customer_age: customerAge,
            account_age_days: userProfile.account_age_days ?? 0,
            transaction_hour: new Date().getHours(),
            transaction_date: new Date().toISOString().slice(0, 10),
            payment_method: paymentMethod,
            product_category: product.category ?? "giftcard",
            customer_location: userProfile.profile?.country ?? billing.country,
            device_used: userProfile.profile?.device_used ?? "web",
          },
          shippingSame
        ),
        placed_at: new Date().toISOString(),
        user_id: userProfile.id,
        payment_method: paymentMethod,
      };

      setPendingOrder(order);
      setFraudModalOpen(true);
      setLoading(false);
    }
  }

  // --- PATCHED: improved confirm order logic using cached prediction or server predict if needed ---
  async function handleConfirmPlaceOrder() {
    if (!pendingOrder) return;
    setLoading(true);
    let predictionObj: Record<string, any> | null = null;

    try {
      // Build transaction object to send to predict endpoint (or for features)
      const txForModel = {
        transaction_amount: Number(product.price) * (Number(quantity) || 1) || Number(total) || 0,
        quantity: Number(quantity) || 1,
        customer_age: Number(userProfile?.profile?.customer_age || 0),
        account_age_days: Number(userProfile?.account_age_days || 0),
        transaction_hour: new Date().getHours(),
        transaction_date: new Date().toISOString().slice(0, 10),
        payment_method: paymentMethod || "credit card",
        product_category: product.category || "unknown",
        customer_location: userProfile?.profile?.country || userProfile?.profile?.city || billing.country || "",
        device_used: userProfile?.profile?.device_used || "desktop",
      };

      // Prefer cached frontend prediction (fast, already computed when showing modal).
      // If not present, call server /predict as a fallback.
      try {
        if (prediction && (typeof prediction.proba === "number" || typeof prediction.cls === "number")) {
          predictionObj = {
            proba: typeof prediction.proba === "number" ? Number(prediction.proba) : undefined,
            cls: typeof prediction.cls === "number" ? Number(prediction.cls) : undefined,
            raw: prediction.raw ?? null,
          };
          // if server returned mapped_input earlier, keep for traceability
          if (prediction.raw && prediction.raw.mapped_input) {
            predictionObj.mapped_input = prediction.raw.mapped_input;
          }
        } else {
          // No cached prediction — attempt server /predict
          const predResp = await axios.post(
            `${API_URL.replace(/\/$/, "")}/predict`,
            { transaction: txForModel },
            { timeout: 6000 }
          );
          const predData = predResp.data || {};

          const proba =
            typeof predData.proba === "number"
              ? predData.proba
              : typeof predData["Fraud Probability"] === "number"
              ? predData["Fraud Probability"]
              : typeof predData["FraudProbability"] === "number"
              ? predData["FraudProbability"]
              : null;

          const cls =
            typeof predData.cls === "number"
              ? predData.cls
              : typeof predData["Predicted Class"] === "number"
              ? predData["Predicted Class"]
              : typeof predData["PredictedClass"] === "number"
              ? predData["PredictedClass"]
              : null;

          predictionObj = {};
          if (proba !== null) predictionObj.proba = Number(proba);
          if (cls !== null) predictionObj.cls = Number(cls);
          // keep raw for traceability
          predictionObj.raw = predData;
          // backend sometimes returns mapped_input (mapped model columns)
          if (predData.mapped_input) predictionObj.mapped_input = predData.mapped_input;
        }
      } catch (predErr) {
        console.warn("Prediction attempt failed during confirm. Using cached 'prediction' if available.", predErr);
        // fallback to cached prediction if available
        if (prediction && (typeof prediction.proba === "number" || typeof prediction.cls === "number")) {
          predictionObj = {
            proba: typeof prediction.proba === "number" ? Number(prediction.proba) : undefined,
            cls: typeof prediction.cls === "number" ? Number(prediction.cls) : undefined,
            raw: prediction.raw ?? null,
          };
          if (prediction.raw && prediction.raw.mapped_input) {
            predictionObj.mapped_input = prediction.raw.mapped_input;
          }
        } else {
          predictionObj = null;
        }
      }

      // Build featuresForPayload: prefer model's mapped_input if available (so frontend shows exact inputs)
      const featuresForPayload = predictionObj?.mapped_input
        ? predictionObj.mapped_input
        : toModelFeatureMap(
            {
              transaction_amount: txForModel.transaction_amount,
              quantity: txForModel.quantity,
              customer_age: txForModel.customer_age,
              account_age_days: txForModel.account_age_days,
              transaction_hour: txForModel.transaction_hour,
              transaction_date: txForModel.transaction_date,
              payment_method: txForModel.payment_method,
              product_category: txForModel.product_category,
              customer_location: txForModel.customer_location,
              device_used: txForModel.device_used,
            } as TxFeatures,
            shippingSame
          );

      // 2) Build order payload expected by backend OrderIn schema (attach prediction, features, fraud_report)
      const orderPayload: any = {
        productId: product.id?.toString?.() || String(product.id),
        productName: product.name,
        unit_price: Number(product.price) || Number(unitPrice) || 0,
        quantity: Number(quantity) || 1,
        total_amount: Number(total),
        currency: product.currency || currency || "USD",
        customer_age: Number(userProfile?.profile?.customer_age || 0),
        account_age_days: Number(userProfile?.account_age_days || 0),
        billing: billing || {},
        shipping: shippingSame ? billing || {} : shipping || {},
        card_last4: (cardNumber.replace(/\D/g, "").slice(-4)) || "0000",
        prediction: predictionObj, // normalized prediction or null
        features: featuresForPayload, // mapped features or model inputs
        fraud_report: {
          prediction: predictionObj,
          features: featuresForPayload,
          billing: billing || {},
          shipping: shippingSame ? billing || {} : shipping || {},
          product: {
            id: product.id,
            name: product.name,
            price: Number(product.price) || Number(unitPrice) || 0,
            currency: product.currency || currency || "USD",
            category: product.category || "unknown",
          },
          placed_at: new Date().toISOString(),
        },
        placed_at: new Date().toISOString(),
        user_id: userProfile?.id || null,
        payment_method: paymentMethod,
      };

      // 3) POST order to backend
      const orderResp = await axios.post(`${API_URL.replace(/\/$/, "")}/orders`, orderPayload);
      const createdOrder = orderResp.data;

      // success UI
      setLoading(false);
      onOrderSuccess?.(createdOrder);
      setFraudModalOpen(false);
      onClose();
    } catch (err: any) {
      console.error("Order create failed:", err);
      setLoading(false);
      alert("Failed to create order; try again.");
    }
  }

  async function handleManualReview() {
    if (!pendingOrder) return;
    setLoading(true);

    // Build the same robust payload but with a manual_review flag
    const txForModel = {
      transaction_amount: Number(product.price) * (Number(quantity) || 1) || Number(total) || 0,
      quantity: Number(quantity) || 1,
      customer_age: Number(userProfile?.profile?.customer_age || 0),
      account_age_days: Number(userProfile?.account_age_days || 0),
      transaction_hour: new Date().getHours(),
      transaction_date: new Date().toISOString().slice(0, 10),
      payment_method: paymentMethod || "credit card",
      product_category: product.category || "unknown",
      customer_location: userProfile?.profile?.country || userProfile?.profile?.city || billing.country || "",
      device_used: userProfile?.profile?.device_used || "desktop",
    };

    const featuresForPayload = toModelFeatureMap(txForModel as TxFeatures, shippingSame);

    const flaggedPayload: any = {
      productId: product.id?.toString?.() || String(product.id),
      productName: product.name,
      unit_price: Number(product.price) || Number(unitPrice) || 0,
      quantity: Number(quantity) || 1,
      total_amount: Number(total),
      currency: product.currency || currency || "USD",
      billing: billing || {},
      shipping: shippingSame ? billing || {} : shipping || {},
      card_last4: (cardNumber.replace(/\D/g, "").slice(-4)) || "0000",
      prediction: prediction, // may be null
      features: featuresForPayload,
      fraud_report: {
        prediction: prediction,
        features: featuresForPayload,
        billing: billing || {},
        shipping: shippingSame ? billing || {} : shipping || {},
        product: {
          id: product.id,
          name: product.name,
          price: Number(product.price) || Number(unitPrice) || 0,
          currency: product.currency || currency || "USD",
          category: product.category || "unknown",
        },
      },
      manual_review: true,
      placed_at: new Date().toISOString(),
      user_id: userProfile?.id || null,
    };

    try {
      await axios.post(`${API_URL.replace(/\/$/, "")}/orders`, flaggedPayload);
      setFraudModalOpen(false);
      onClose();
    } catch (err) {
      console.error("Manual review post failed:", err);
      alert("Failed to flag for manual review");
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  // Only show checkout UI when fraud modal is closed (fixes z-index overlap)
  return (
    <>
      {!fraudModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-2xl rounded-lg bg-white p-4 shadow-xl">
            <div className="flex justify-between mb-4">
              <h3 className="font-semibold text-lg">Checkout — {product.name}</h3>
              <button onClick={onClose}>✕</button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs">Unit price</label>
                <input
                  readOnly
                  className="w-full border bg-gray-100 px-3 py-2"
                  value={`${currency} ${unitPrice.toFixed(2)}`}
                />
              </div>

              <div>
                <label className="text-xs">Quantity</label>
                <input
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value.replace(/[^\d]/g, ""))}
                  className="w-full border px-3 py-2"
                />
              </div>

              <div>
                <label className="text-xs">Total</label>
                <input
                  readOnly
                  className="w-full border bg-gray-100 px-3 py-2"
                  value={`${currency} ${total.toFixed(2)}`}
                />
              </div>
            </div>

            <div className="mt-4">
              <p className="text-sm font-medium mb-1">Billing address</p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Full name"
                  value={billing.fullName}
                  onChange={(e) => setBilling({ ...billing, fullName: e.target.value })}
                  className="border px-3 py-2"
                />
                <input
                  placeholder="Address"
                  value={billing.address1}
                  onChange={(e) => setBilling({ ...billing, address1: e.target.value })}
                  className="border px-3 py-2"
                />
                <input
                  placeholder="City"
                  value={billing.city}
                  onChange={(e) => setBilling({ ...billing, city: e.target.value })}
                  className="border px-3 py-2"
                />
                <input
                  placeholder="Postal"
                  value={billing.postal}
                  onChange={(e) => setBilling({ ...billing, postal: e.target.value })}
                  className="border px-3 py-2"
                />
                <input
                  placeholder="Country"
                  value={billing.country}
                  onChange={(e) => setBilling({ ...billing, country: e.target.value })}
                  className="border px-3 py-2 col-span-2"
                />
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                id="shippingSame"
                type="checkbox"
                checked={shippingSame}
                onChange={() => setShippingSame((s) => !s)}
              />
              <label htmlFor="shippingSame" className="text-sm">
                Shipping same as billing
              </label>
            </div>

            {!shippingSame && (
              <div className="mt-3">
                <p className="text-sm font-medium mb-1">Shipping address</p>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    placeholder="Full name"
                    value={shipping.fullName}
                    onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                    className="border px-3 py-2"
                  />
                  <input
                    placeholder="Address"
                    value={shipping.address1}
                    onChange={(e) => setShipping({ ...shipping, address1: e.target.value })}
                    className="border px-3 py-2"
                  />
                  <input
                    placeholder="City"
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    className="border px-3 py-2"
                  />
                  <input
                    placeholder="Postal"
                    value={shipping.postal}
                    onChange={(e) => setShipping({ ...shipping, postal: e.target.value })}
                    className="border px-3 py-2"
                  />
                  <input
                    placeholder="Country"
                    value={shipping.country}
                    onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                    className="border px-3 py-2 col-span-2"
                  />
                </div>
              </div>
            )}

            <div className="mt-4">
              <p className="mb-2 text-sm font-medium">Card details</p>
              <div className="grid grid-cols-4 gap-3">
                <input
                  placeholder="Card number"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="col-span-2 border px-3 py-2"
                />
                <input
                  placeholder="MM/YY"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="border px-3 py-2"
                />
                <input
                  placeholder="CVV"
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value)}
                  className="border px-3 py-2"
                />
                <input
                  placeholder="Card holder"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="col-span-2 border px-3 py-2"
                />
              </div>

              <div className="mt-2">
                <label className="text-xs">Payment method</label>
                <select
                  className="w-full border px-3 py-2"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="credit card">credit card</option>
                  <option value="debit card">debit card</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button onClick={onClose} className="border px-4 py-2">
                Cancel
              </button>
              <button
                onClick={handleCheckAndOpenFraudModal}
                disabled={loading}
                className="bg-blue-600 text-white px-4 py-2 rounded"
              >
                {loading ? "Checking..." : "Check Fraud & Continue"}
              </button>
            </div>
          </div>
        </div>
      )}

      <FraudResultModal
        open={fraudModalOpen}
        onClose={() => setFraudModalOpen(false)}
        onConfirm={handleConfirmPlaceOrder}
        onRequestReview={handleManualReview}
        data={{
          productName: product.name,
          total_amount: total,
          currency,
          quantity: qty,
          prediction,
          userProfile,
          threshold: FRAUD_THRESHOLD,
          features: featuresForModal,
        }}
      />
    </>
  );
};

export default CheckoutModal;
