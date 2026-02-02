# backend/db.py
from sqlmodel import SQLModel, create_engine, Session

DB_URL = "sqlite:///./app.db"
engine = create_engine(DB_URL, connect_args={"check_same_thread": False})

def init_db():
    SQLModel.metadata.create_all(engine)

def get_session():
    return Session(engine)
