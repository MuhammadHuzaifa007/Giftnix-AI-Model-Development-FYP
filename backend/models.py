# backend/models.py
from typing import Optional
from datetime import datetime
from sqlmodel import Field, SQLModel, JSON

class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    name: str
    password: str  # demo only; hash in production
    role: str = "user"  # "user" | "admin"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    customer_age: Optional[int] = None
    payment_method: Optional[str] = None
    device_used: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None

class AuditLog(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    ts: datetime = Field(default_factory=datetime.utcnow, index=True)
    user_id: Optional[int] = Field(default=None, index=True)
    event: str  # "signup" | "signin" | "purchase"
    details: Optional[dict] = Field(sa_column=JSON, default=None)

class Purchase(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    ts: datetime = Field(default_factory=datetime.utcnow, index=True)
    user_id: int = Field(index=True)
    product_id: str
    product_name: str
    unit_price: float
    quantity: int
    total_amount: float
    currency: str = "USD"
    prediction_proba: Optional[float] = None
    prediction_class: Optional[int] = None
    billing: Optional[dict] = Field(sa_column=JSON, default=None)
    shipping: Optional[dict] = Field(sa_column=JSON, default=None)
