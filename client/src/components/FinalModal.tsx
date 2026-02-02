import React from "react";

interface FraudResultModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onRequestReview?: () => void;
  data: {
    productName: string;
    total_amount: number;
    currency: string;
    quantity: number;
    prediction?: { proba?: number; cls?: number } | null;
    userProfile?: {
      name?: string;
      profile?: { country?: string; device_used?: string };
      account_age_days?: number;
    };
    threshold?: number;
  };
}

export default function FraudResultModal({
  open,
  onClose,
  onConfirm,
  onRequestReview,
  data,
}: FraudResultModalProps) {
  if (!open) return null;

  const thr = data.threshold ?? 0.5;
  const proba = data.prediction?.proba ?? 0;
  const cls = data.prediction?.cls;
  const denied = cls === 1 || (typeof proba === "number" && proba >= thr);
  const probaPct = Math.round((proba ?? 0) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className={`text-2xl font-bold ${denied ? "text-red-600" : "text-green-600"}`}>
              {denied ? "⚠️ Transaction Denied (High Risk)" : "✅ Transaction Approved"}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {denied
                ? "Our fraud model marked this purchase as high risk."
                : "Model indicates low fraud risk. You can proceed to place the order."}
            </p>
          </div>

          <div className="text-right text-sm">
            <div className="font-medium">Fraud score</div>
            <div className="mt-1 text-lg">{probaPct}%</div>
            <div className="text-xs text-muted-foreground">Threshold {(thr * 100).toFixed(0)}%</div>
          </div>
        </div>

        <hr className="my-4" />

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Product</div>
            <div className="font-medium">{data.productName}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Amount</div>
            <div className="font-medium">{data.currency} {data.total_amount.toLocaleString()}</div>
          </div>

          <div>
            <div className="text-xs text-muted-foreground">Quantity</div>
            <div className="font-medium">{data.quantity}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Account age</div>
            <div className="font-medium">{data.userProfile?.account_age_days ?? "—"} days</div>
          </div>

          <div>
            <div className="text-xs text-muted-foreground">Country</div>
            <div className="font-medium">{data.userProfile?.profile?.country ?? "—"}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Device</div>
            <div className="font-medium">{data.userProfile?.profile?.device_used ?? "—"}</div>
          </div>
        </div>

        <div className="mt-4 p-3 rounded border bg-gray-50 text-sm">
          {denied ? (
            <>
              <p className="mb-2">This transaction is considered high risk. To protect your account, we recommend:</p>
              <ul className="list-disc pl-5 text-sm">
                <li>Contact support if this is a legitimate purchase.</li>
                <li>Request manual review so our team can verify the order.</li>
                <li>Use a different payment method or lower quantity.</li>
              </ul>
            </>
          ) : (
            <p className="mb-0">This purchase appears low risk. Click <b>Confirm & Place Order</b> to finalize the transaction.</p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="rounded border px-4 py-2 bg-white text-sm">Close</button>

          {denied ? (
            <>
              <button onClick={() => { onRequestReview?.(); onClose(); }} className="rounded px-4 py-2 bg-yellow-500 text-white text-sm">Request Manual Review</button>
              <button onClick={onClose} className="rounded px-4 py-2 bg-red-600 text-white text-sm">Cancel Purchase</button>
            </>
          ) : (
            <button onClick={() => { onConfirm(); }} className="rounded px-4 py-2 bg-blue-600 text-white text-sm">Confirm & Place Order</button>
          )}
        </div>
      </div>
    </div>
  );
}
