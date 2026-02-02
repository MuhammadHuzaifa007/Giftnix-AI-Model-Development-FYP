# backend/schemas.py
from typing import Optional, Dict, Any
from pydantic import BaseModel

class SignupIn(BaseModel):
    username: str
    name: str
    password: str
    profile: Dict[str, Any]  # customer_age, payment_method, device_used, country, city

class LoginIn(BaseModel):
    username: str
    password: str

class AuthOut(BaseModel):
    ok: bool
    token: str
    user: Dict[str, Any]

class OrderIn(BaseModel):
    product_id: str
    product_name: str
    unit_price: float
    quantity: int
    total_amount: float
    currency: str = "USD"
    billing: Optional[dict] = None
    shipping: Optional[dict] = None
    prediction_proba: Optional[float] = None
    prediction_class: Optional[int] = None
