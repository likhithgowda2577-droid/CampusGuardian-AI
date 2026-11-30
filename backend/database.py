from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Boolean, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import datetime
import os

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DB_PATH = os.path.join(BASE_DIR, 'campusguardian.db')
engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})
Base = declarative_base()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True, index=True)
    classroom = Column(String, default="Default Classroom")
    appliance = Column(String)
    status = Column(String)  # ON/OFF
    occupancy = Column(Integer)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    duration_seconds = Column(Integer, default=0)
    energy_wasted_kwh = Column(Float, default=0.0)
    cost = Column(Float, default=0.0)
    explanation = Column(String)

class DetectionHistory(Base):
    __tablename__ = "detection_history"
    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    occupancy = Column(Integer)
    appliances = Column(JSON)  # dict of appliance statuses
    energy = Column(JSON)  # snapshot of energy calculations

async def init_db():
    Base.metadata.create_all(bind=engine)
