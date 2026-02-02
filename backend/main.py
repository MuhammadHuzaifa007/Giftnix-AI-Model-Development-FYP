# backend/main.py
from fastapi import FastAPI, HTTPException, Header, Query
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional, Dict, Any, List
from datetime import datetime, timezone
import pathlib, json, os, uuid

# Optional ML imports (kept safe if artifacts not present)
import numpy as np
import pandas as pd
import joblib
from tensorflow import keras
import io, csv
from fastapi.responses import StreamingResponse
from collections import Counter
from typing import Tuple

# =========================
# JSON "DATABASE" SETUP
# =========================
DATA_DIR = pathlib.Path("data")
USERS_FILE = DATA_DIR / "users.json"
ORDERS_FILE = DATA_DIR / "orders.json"
ACTIVITY_FILE = DATA_DIR / "activity.jsonl"
DATA_DIR.mkdir(exist_ok=True)

def _now_iso() -> str:
    return datetime.now(tz=timezone.utc).isoformat()

def _load_json(path: pathlib.Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default

def _save_json(path: pathlib.Path, obj):
    path.write_text(json.dumps(obj, indent=2), encoding="utf-8")

def load_users() -> Dict[str, Dict[str, Any]]:
    return _load_json(USERS_FILE, {})

def save_users(users: Dict[str, Dict[str, Any]]):
    _save_json(USERS_FILE, users)

def load_orders() -> List[Dict[str, Any]]:
    return _load_json(ORDERS_FILE, [])

def save_orders(orders: List[Dict[str, Any]]):
    _save_json(ORDERS_FILE, orders)

def append_activity(event: str, user_id: Optional[str] = None, details: Optional[Dict[str, Any]] = None):
    rec = {
        "id": str(uuid.uuid4()),
        "ts": _now_iso(),
        "event": event,          # "signup" | "signin" | "purchase" | "admin_login" | ...
        "user_id": user_id,
        "details": details or {}
    }
    with ACTIVITY_FILE.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec) + "\n")

def read_activity(limit: int = 100) -> List[Dict[str, Any]]:
    if not ACTIVITY_FILE.exists():
        return []
    rows: List[Dict[str, Any]] = []
    with ACTIVITY_FILE.open("r", encoding="utf-8") as f:
        for ln in f:
            try:
                rows.append(json.loads(ln))
            except Exception:
                pass
    rows.sort(key=lambda r: r.get("ts", ""), reverse=True)
    return rows[:limit]

# =========================
# FASTAPI + CORS
# =========================
app = FastAPI(title="Giftnix Fraud API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # dev; tighten for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================
# OPTIONAL MODEL LOADING
# =========================
MODEL_PATH = "artifacts/cnn_fraud_model.keras"
PREPROCESS_PATH = "artifacts/preprocess.joblib"
META_PATH = "artifacts/metadata.json"

model = None
preprocess = None
meta = {}
num_cols: List[str] = []
cat_cols: List[str] = []
thr: float = 0.5
use_svd: bool = False
svd = None

try:
    if os.path.exists(MODEL_PATH):
        model = keras.models.load_model(MODEL_PATH)
    if os.path.exists(PREPROCESS_PATH):
        preprocess = joblib.load(PREPROCESS_PATH)
    if os.path.exists(META_PATH):
        meta = json.loads(pathlib.Path(META_PATH).read_text(encoding="utf-8"))
        num_cols = meta.get("num_cols", [])
        cat_cols = meta.get("cat_cols", [])
        thr = float(meta.get("threshold", 0.5))
        use_svd = bool(meta.get("use_svd", False))
    if use_svd and os.path.exists("artifacts/svd.joblib"):
        svd = joblib.load("artifacts/svd.joblib")
except Exception as e:
    print("⚠️ Model load warning:", e)

def _to_dense(X):
    if hasattr(X, "toarray"):
        return X.toarray().astype("float32")
    return X.astype("float32")

def _predict_one(feature_dict: dict):
    if model is None or preprocess is None:
        raise HTTPException(status_code=500, detail="Model or preprocess not available on server")
    row = pd.DataFrame([feature_dict])
    for c in num_cols:
        if c not in row.columns:
            row[c] = np.nan
    for c in cat_cols:
        if c not in row.columns:
            row[c] = ""
    row = row[num_cols + cat_cols]
    Xp = preprocess.transform(row)
    Xd = svd.transform(Xp).astype("float32") if (use_svd and svd is not None) else _to_dense(Xp)
    X_cnn = Xd.reshape((-1, Xd.shape[1], 1))
    proba = model.predict(X_cnn, verbose=0).ravel()[0]
    yhat = int(proba >= thr)
    return {"Fraud Probability": float(proba), "Predicted Class": yhat}

# =========================
# SCHEMAS
# =========================
class Transaction(BaseModel):
    transaction: dict

class SignupModel(BaseModel):
    name: str
    username: Optional[str] = None
    password: str
    fingerprint: Optional[str] = None
    profile: dict  # expects keys like: customer_age, device_used, country, city

class UserOut(BaseModel):
    id: str
    name: str
    username: Optional[str]
    created_at: str
    account_age_days: int
    profile: dict

class LoginBody(BaseModel):
    username: str   # can be username OR full name
    password: str

class AdminLoginBody(BaseModel):
    username: str
    password: str

class OrderIn(BaseModel):
    productId: str
    productName: str
    unit_price: float
    quantity: int
    total_amount: float
    currency: str = "USD"
    customer_age: Optional[int] = None
    account_age_days: Optional[int] = 0
    billing: dict
    shipping: dict
    card_last4: str
    prediction: Optional[dict] = None
    placed_at: Optional[str] = None
    user_id: Optional[str] = None

class OrderOut(OrderIn):
    id: str
    created_at: str

# =========================
# USERS
# =========================
@app.post("/users", response_model=UserOut)
def create_user(payload: SignupModel):
    # basic age validation
    try:
        age = int(payload.profile.get("customer_age", 0))
    except Exception:
        raise HTTPException(status_code=422, detail="Invalid customer_age")
    if age < 18 or age > 120:
        raise HTTPException(status_code=422, detail="customer_age must be >= 18 and reasonable")

    users = load_users()

    # unique username if provided
    if payload.username:
        if any((u.get("username") or "").lower() == payload.username.lower() for u in users.values()):
            raise HTTPException(status_code=409, detail="username already exists")

    uid = str(uuid.uuid4())
    now_iso = _now_iso()
    user_obj = {
        "id": uid,
        "name": payload.name,
        "username": payload.username or payload.name,   # fallback to name
        "password": payload.password,                   # demo only (plaintext)
        "fingerprint": payload.fingerprint,
        "profile": payload.profile,
        "created_at": now_iso
    }
    users[uid] = user_obj
    save_users(users)

    append_activity("signup", user_id=uid, details={"username": user_obj["username"]})

    return UserOut(
        id=uid,
        name=user_obj["name"],
        username=user_obj["username"],
        created_at=now_iso,
        account_age_days=0,
        profile=user_obj["profile"]
    )

@app.get("/users", response_model=List[UserOut])
def list_users():
    users = load_users()
    out: List[UserOut] = []
    for u in users.values():
        try:
            created = datetime.fromisoformat(u["created_at"])
            days = max(0, (datetime.now(tz=timezone.utc) - created).days)
        except Exception:
            days = 0
        out.append(UserOut(
            id=u["id"],
            name=u.get("name"),
            username=u.get("username"),
            created_at=u.get("created_at"),
            account_age_days=days,
            profile=u.get("profile", {})
        ))
    return out

@app.get("/users/{user_id}", response_model=UserOut)
def get_user(user_id: str):
    users = load_users()
    if user_id not in users:
        raise HTTPException(status_code=404, detail="user not found")
    u = users[user_id]
    try:
        created = datetime.fromisoformat(u["created_at"])
        days = max(0, (datetime.now(tz=timezone.utc) - created).days)
    except Exception:
        days = 0
    return UserOut(
        id=u["id"],
        name=u.get("name"),
        username=u.get("username"),
        created_at=u.get("created_at"),
        account_age_days=days,
        profile=u.get("profile", {})
    )

# =========================
# AUTH
# =========================
# Demo admin credentials (replace with ENV/DB in production)
ADMIN_USERS = [{"username": "admin", "password": "admin123", "name": "Giftnix Admin"}]

@app.post("/auth/admin")
def auth_admin(body: AdminLoginBody):
    adm = next((a for a in ADMIN_USERS
                if a["username"].lower() == body.username.lower()
                and a["password"] == body.password), None)
    if not adm:
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    append_activity("admin_login", None, {"username": adm["username"]})
    return {"role": "admin", "name": adm["name"], "username": adm["username"], "token": "dev-admin-token"}

@app.post("/auth/login")
def auth_login(body: LoginBody):
    users = load_users()
    # try username, fallback to name (helps older accounts)
    candidate = next(
        (u for u in users.values()
         if (u.get("username") or "").lower() == body.username.lower()), None
    ) or next(
        (u for u in users.values()
         if (u.get("name") or "").lower() == body.username.lower()), None
    )

    if not candidate or candidate.get("password") != body.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    append_activity("signin", candidate["id"], {"username": candidate.get("username")})

    # compute account age days
    try:
        created = datetime.fromisoformat(candidate["created_at"])
        age_days = max(0, (datetime.now(tz=timezone.utc) - created).days)
    except Exception:
        age_days = 0

    # never return password
    sanitized = {
        "id": candidate["id"],
        "name": candidate.get("name"),
        "username": candidate.get("username"),
        "created_at": candidate.get("created_at"),
        "account_age_days": age_days,
        "profile": candidate.get("profile", {})
    }
    return {"ok": True, "type": "user", "token": f"dev-token-{candidate['id']}", "user": sanitized}

# =========================
# ORDERS
# =========================
@app.post("/orders", response_model=OrderOut)
def create_order(order: OrderIn, authorization: Optional[str] = Header(default=None)):
    # basic validation
    if order.quantity < 1 or order.total_amount <= 0:
        raise HTTPException(status_code=422, detail="Invalid amount/quantity")

    orders = load_orders()
    oid = str(uuid.uuid4())
    created_at = _now_iso()
    doc = order.dict()
    doc.update({"id": oid, "created_at": created_at})
    orders.append(doc)
    save_orders(orders)

    append_activity("purchase", order.user_id, {
        "product_id": order.productId,
        "total": order.total_amount,
        "currency": order.currency
    })

    return OrderOut(**doc)

@app.get("/orders", response_model=List[OrderOut])
def list_orders():
    return load_orders()

# =========================
# ADMIN ACTIVITY FEED
# =========================
@app.get("/admin/activity")
def admin_activity(limit: int = Query(100, ge=1, le=1000)):
    items = read_activity(limit)
    return {"items": items, "count": len(items)}

# =========================
# PREDICTION HELPERS & MAPPING
# =========================

# Map frontend camelCase keys to model expected column names
MODEL_COLS_MAP = {
    "transaction_amount": "Transaction Amount",
    "quantity": "Quantity",
    "customer_age": "Customer Age",
    "account_age_days": "Account Age Days",
    "transaction_hour": "Transaction Hour",
    "transaction_date": "Transaction Date",
    "payment_method": "Payment Method",
    "product_category": "Product Category",
    "customer_location": "Customer Location",
    "device_used": "Device Used",
    # Add any extra aliases if your frontend might send different keys
    "transactionAmount": "Transaction Amount",
    "accountAgeDays": "Account Age Days",
    "customerLocation": "Customer Location",
}

def _is_numeric_col(colname: str) -> bool:
    # treat model numeric columns from metadata
    try:
        return colname in num_cols
    except Exception:
        # fallback heuristic: contains 'amount', 'age', 'quantity', 'hour'
        n = colname.lower()
        return any(k in n for k in ("amount", "age", "quantity", "hour", "count", "total"))

def _prepare_model_input(tx: dict) -> dict:
    """
    Convert incoming tx dict (camelCase or model-named) into a dict with model column names
    expected by _predict_one. Use metadata num_cols/cat_cols to set sensible defaults.
    """
    model_input = {}

    # If client already sent model-style keys (e.g. "Transaction Amount"), accept them
    # Otherwise map camelCase to model column names using MODEL_COLS_MAP
    for src_key, model_key in MODEL_COLS_MAP.items():
        if src_key in tx:
            model_input[model_key] = tx[src_key]
        elif model_key in tx:
            model_input[model_key] = tx[model_key]

    # Also accept any keys that already match model columns (from metadata)
    for col in (num_cols + cat_cols):
        if col in tx and col not in model_input:
            model_input[col] = tx[col]

    # Now ensure we have all numeric and categorical columns set - fill defaults
    for c in num_cols:
        if c not in model_input:
            # try common camelCase variations
            camel = c.replace(" ", "").lower()
            found = None
            for k in tx:
                if k.lower().replace("_", "").replace(" ", "") == camel:
                    found = tx[k]
                    break
            model_input[c] = 0 if found is None else found

    for c in cat_cols:
        if c not in model_input:
            model_input[c] = ""  # default empty string for unseen categories

    # Cast numeric-looking columns to numbers where possible
    for k, v in list(model_input.items()):
        if _is_numeric_col(k):
            try:
                model_input[k] = float(v) if v != "" and v is not None else 0.0
            except Exception:
                model_input[k] = 0.0

    return model_input

# New /predict endpoint: maps payload -> model columns -> call _predict_one
@app.post("/predict")
def predict(body: Transaction):
    tx = body.transaction or {}

    # Defensive: if client passed a nested "transaction" with model keys already, accept them.
    # Map camelCase keys into model input
    model_input = _prepare_model_input(tx)

    # (Optional) log model_input for debugging — comment out in production
    print("DEBUG /predict incoming tx:", tx)
    print("DEBUG /predict mapped model_input:", model_input)

    # If model or preprocess missing, return a clear error (existing _predict_one will raise)
    try:
        res = _predict_one(model_input)
    except HTTPException as he:
        raise he
    except Exception as e:
        # return mapping info to debug quickly
        raise HTTPException(status_code=500, detail={"msg": "prediction failed", "error": str(e), "input": model_input})

    # Create friendly, stable return object
    proba = None
    pred_cls = None

    # _predict_one returns {"Fraud Probability": float, "Predicted Class": int} normally
    if isinstance(res, dict):
        # try to find probability
        for k, v in res.items():
            kl = k.lower()
            if "probab" in kl or "fraud_proba" in kl or "fraud probability" in kl or "proba" == kl:
                try:
                    proba = float(v)
                except Exception:
                    pass
            if "predicted" in kl and ("class" in kl or "pred_at_thr" in kl):
                try:
                    pred_cls = int(v)
                except Exception:
                    pass

        # fallback keys
        if proba is None and "Fraud Probability" in res:
            proba = float(res["Fraud Probability"])
        if pred_cls is None and "Predicted Class" in res:
            pred_cls = int(res["Predicted Class"])

    # final fallback: if still None set safe defaults
    proba = float(proba) if proba is not None else 0.0
    pred_cls = int(pred_cls) if pred_cls is not None else (1 if proba >= thr else 0)

    # Return both normalized keys and the raw model output for debugging
    return {
        "Fraud Probability": proba,
        "Predicted Class": pred_cls,
        # duplicate-friendly keys used by some frontend code
        "proba": proba,
        "cls": pred_cls,
        "raw": res,
        "mapped_input": model_input,  # optional: remove in production if verbose
    }

# =========================
# HEALTH
# =========================
@app.get("/")
def root():
    return {"status": "ok", "service": "fraud-api", "version": "1.0"}


# Helper: compute totals/stats from orders
def _compute_stats(orders: list, fraud_threshold: float = 0.5) -> dict:
    total_tx = len(orders)
    total_amount = sum(o.get("total_amount", 0) for o in orders)
    fraud_count = 0
    fraud_amount = 0.0
    per_user_amount = Counter()
    per_day = Counter()
    for o in orders:
        pred = o.get("prediction") or {}
        proba = pred.get("proba") if pred.get("proba") is not None else pred.get("Fraud Probability") if pred.get("Fraud Probability") is not None else None
        cls = pred.get("cls") if pred.get("cls") is not None else pred.get("Predicted Class") if pred.get("Predicted Class") is not None else None
        is_fraud = False
        if cls == 1:
            is_fraud = True
        elif isinstance(proba, (int, float)) and proba >= fraud_threshold:
            is_fraud = True
        if is_fraud:
            fraud_count += 1
            fraud_amount += o.get("total_amount", 0)
        uid = o.get("user_id")
        per_user_amount[uid] += o.get("total_amount", 0)
        dt = o.get("placed_at", "")[:10]
        per_day[dt] += 1

    top_users = [{"user_id": u, "amount": amt} for u, amt in per_user_amount.most_common(10)]
    return {
        "total_transactions": total_tx,
        "total_amount": total_amount,
        "fraud_count": fraud_count,
        "fraud_amount": fraud_amount,
        "fraud_rate": (fraud_count / total_tx) if total_tx else 0,
        "top_users": top_users,
        "daily_counts": dict(per_day),
    }

# 1) GET /admin/customers - basic customer list with stats
@app.get("/admin/customers")
def admin_list_customers():
    users = load_users()
    orders = load_orders()
    spend = {}
    for o in orders:
        uid = o.get("user_id")
        spend[uid] = spend.get(uid, 0) + o.get("total_amount", 0)
    out = []
    for uid, u in users.items():
        created = u.get("created_at")
        out.append({
            "id": uid,
            "name": u.get("name"),
            "username": u.get("username"),
            "created_at": created,
            "profile": u.get("profile", {}),
            "total_spent": spend.get(uid, 0),
        })
    out.sort(key=lambda x: x.get("created_at") or "", reverse=True)
    return {"items": out, "count": len(out)}

@app.get("/admin/customers/{user_id}/orders")
def admin_customer_orders(user_id: str):
    orders = load_orders()
    user_orders = [o for o in orders if o.get("user_id") == user_id]
    user_orders.sort(key=lambda x: x.get("placed_at") or "", reverse=True)
    return {"items": user_orders, "count": len(user_orders)}

@app.get("/admin/frauds")
def admin_list_frauds(min_proba: float = 0.5, flagged_only: bool = False):
    orders = load_orders()
    items = []
    for o in orders:
        pred = o.get("prediction") or {}
        proba = None
        if isinstance(pred.get("proba"), (int, float)):
            proba = pred.get("proba")
        elif isinstance(pred.get("Fraud Probability"), (int, float)):
            proba = pred.get("Fraud Probability")
        flagged = o.get("admin_flagged", False)
        if flagged_only and not flagged:
            continue
        if flagged or (proba is not None and proba >= min_proba):
            items.append(o)
    items.sort(key=lambda x: (x.get("prediction") or {}).get("proba", 0), reverse=True)
    return {"items": items, "count": len(items)}

from pydantic import BaseModel
class FlagIn(BaseModel):
    flagged: bool
    reason: Optional[str] = None

@app.post("/admin/orders/{order_id}/flag")
def admin_flag_order(order_id: str, payload: FlagIn):
    orders = load_orders()
    found = False
    for o in orders:
        if o.get("id") == order_id:
            o["admin_flagged"] = bool(payload.flagged)
            if payload.reason:
                notes = o.get("admin_notes", [])
                notes.append({"ts": _now_iso(), "note": payload.reason})
                o["admin_notes"] = notes
            found = True
            break
    if not found:
        raise HTTPException(status_code=404, detail="order not found")
    save_orders(orders)
    append_activity("admin_flag", user_id=o.get("user_id"), details={"order_id": order_id, "flagged": payload.flagged})
    return {"ok": True, "order_id": order_id, "flagged": payload.flagged}

@app.get("/admin/stats")
def admin_stats(fraud_threshold: float = 0.5):
    orders = load_orders()
    stats = _compute_stats(orders, fraud_threshold=fraud_threshold)
    users = load_users()
    stats["user_count"] = len(users)
    return stats

@app.get("/admin/export/orders.csv")
def admin_export_orders(min_proba: float = 0.0):
    orders = load_orders()
    filtered = []
    for o in orders:
        pred = o.get("prediction") or {}
        proba = pred.get("proba") if pred.get("proba") is not None else pred.get("Fraud Probability")
        if proba is None or proba >= min_proba:
            filtered.append(o)

    def generate():
        buf = io.StringIO()
        writer = csv.writer(buf)
        headers = ["id","user_id","productId","total_amount","currency","placed_at","pred_proba","pred_class","admin_flagged"]
        writer.writerow(headers)
        yield buf.getvalue()
        buf.seek(0); buf.truncate(0)
        for o in filtered:
            pred = o.get("prediction") or {}
            proba = pred.get("proba") if pred.get("proba") is not None else pred.get("Fraud Probability")
            cls = pred.get("cls") if pred.get("cls") is not None else pred.get("Predicted Class")
            writer.writerow([o.get("id"), o.get("user_id"), o.get("productId"), o.get("total_amount"), o.get("currency"), o.get("placed_at"), proba, cls, o.get("admin_flagged", False)])
            yield buf.getvalue()
            buf.seek(0); buf.truncate(0)

    return StreamingResponse(generate(), media_type="text/csv", headers={"Content-Disposition":"attachment; filename=orders_export.csv"})

# =========================
# FIXED: /admin/recent-orders now returns consistent fraud_report + fields
# =========================
@app.get("/admin/recent-orders")
def admin_recent_orders(limit: int = 50):
    orders = load_orders()

    # Ensure placed_at exists (use created_at fallback) for sorting
    for o in orders:
        if not o.get("placed_at") and o.get("created_at"):
            o["placed_at"] = o.get("created_at")

    # sort by placed_at desc (string ISO sorts OK)
    orders.sort(key=lambda x: x.get("placed_at") or "", reverse=True)

    items = []
    for o in orders[:limit]:
        # Start with a shallow copy so we don't mutate stored order in file
        item = dict(o)

        # Normalise prediction and features — ensure `prediction` key exists (may be None)
        pred = item.get("prediction") or item.get("pred") or (item.get("fraud_report") or {}).get("prediction") or None
        features = item.get("features") or (item.get("fraud_report") or {}).get("features") or item.get("mapped_input") or item.get("mappedInput") or None

        # Build a consistent fraud_report object so frontend reads same shape
        fraud_report = item.get("fraud_report") or {}
        # Only set subkeys when present (keep existing if present)
        fraud_report.setdefault("prediction", pred)
        fraud_report.setdefault("features", features or {})
        fraud_report.setdefault("billing", item.get("billing", {}))
        fraud_report.setdefault("shipping", item.get("shipping", {}))
        fraud_report.setdefault("placed_at", item.get("placed_at"))
        fraud_report.setdefault("product", {
            "id": item.get("productId") or item.get("product_id") or "",
            "name": item.get("productName") or item.get("product_name") or "",
            "price": item.get("unit_price") or item.get("price") or item.get("total_amount") or 0,
            "currency": item.get("currency") or "USD",
            "category": item.get("product_category") or item.get("category")
        })

        # Attach normalized prediction object at top-level as well for backward compat
        # (keep existing .prediction if present)
        if "prediction" not in item:
            item["prediction"] = pred

        # attach features as top-level for older frontends
        if "features" not in item:
            item["features"] = features or {}

        # attach fraud_report
        item["fraud_report"] = fraud_report

        items.append(item)

    return {"items": items, "count": min(limit, len(orders))}

# SECOND /admin/frauds route alias kept for compatibility
@app.get("/admin/frauds")
def admin_frauds(min_proba: float = Query(0.5, ge=0, le=1)):
    orders = load_orders()
    frauds = []
    for o in orders:
        pred = o.get("prediction")
        if not pred:
            continue
        p = (
            pred.get("Fraud Probability")
            or pred.get("proba")
            or pred.get("fraud_proba")
        )
        if p is not None and p >= min_proba:
            frauds.append(o)
    return {"items": frauds, "count": len(frauds)}
