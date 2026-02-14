from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Optional
import uuid
from datetime import datetime, timezone
import math
import json
import asyncio
from groq import Groq

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

GROQ_API_KEY = os.environ.get('GROQ_API_KEY', 'sk-emergent-07892167e1817E4096')
groq_client = Groq(api_key=GROQ_API_KEY, base_url="https://api.emergent.sh/v1/groq")

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, rider_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[rider_id] = websocket
        logger.info(f"Rider {rider_id} connected")
    
    def disconnect(self, rider_id: str):
        if rider_id in self.active_connections:
            del self.active_connections[rider_id]
            logger.info(f"Rider {rider_id} disconnected")
    
    async def broadcast_emergency(self, emergency_data: dict, nearby_riders: List[str]):
        for rider_id in nearby_riders:
            if rider_id in self.active_connections:
                try:
                    await self.active_connections[rider_id].send_json(emergency_data)
                except Exception as e:
                    logger.error(f"Error broadcasting to {rider_id}: {e}")
    
    async def send_message(self, rider_id: str, message: dict):
        if rider_id in self.active_connections:
            try:
                await self.active_connections[rider_id].send_json(message)
            except Exception as e:
                logger.error(f"Error sending message to {rider_id}: {e}")

manager = ConnectionManager()

class Rider(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    latitude: float
    longitude: float
    status: str = "active"
    last_update: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    breadcrumbs: List[Dict[str, float]] = Field(default_factory=list)

class SensorData(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rider_id: str
    acceleration_x: float
    acceleration_y: float
    acceleration_z: float
    magnitude: float
    latitude: float
    longitude: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FatigueData(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rider_id: str
    work_duration_hours: float
    fatigue_score: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Emergency(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rider_id: str
    type: str
    risk_level: str
    latitude: float
    longitude: float
    message: str
    nearby_riders: List[str] = Field(default_factory=list)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: str = "active"

class Hazard(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    latitude: float
    longitude: float
    type: str
    description: str
    severity: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class RiderCreate(BaseModel):
    name: str
    phone: str
    latitude: float
    longitude: float

class LocationUpdate(BaseModel):
    latitude: float
    longitude: float

class SensorDataCreate(BaseModel):
    rider_id: str
    acceleration_x: float
    acceleration_y: float
    acceleration_z: float
    latitude: float
    longitude: float

class FatigueDataCreate(BaseModel):
    rider_id: str
    work_duration_hours: float

class HazardCreate(BaseModel):
    latitude: float
    longitude: float
    type: str
    description: str
    severity: str

def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2) * math.sin(dlat/2) + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2) * math.sin(dlon/2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

async def get_nearby_riders(latitude: float, longitude: float, radius_km: float = 1.0) -> List[str]:
    riders = await db.riders.find({"status": "active"}, {"_id": 0}).to_list(1000)
    nearby = []
    for rider in riders:
        distance = calculate_distance(latitude, longitude, rider['latitude'], rider['longitude'])
        if distance <= radius_km:
            nearby.append(rider['id'])
    return nearby

async def classify_risk_with_ai(sensor_data: dict, fatigue_data: dict = None) -> dict:
    try:
        prompt = f"""Analyze this emergency situation for a delivery rider:

Sensor Data:
- Acceleration magnitude: {sensor_data.get('magnitude', 0):.2f} m/s²
- Location: ({sensor_data.get('latitude')}, {sensor_data.get('longitude')})

Fatigue Data:
- Work duration: {fatigue_data.get('work_duration_hours', 0) if fatigue_data else 0} hours
- Fatigue score: {fatigue_data.get('fatigue_score', 0) if fatigue_data else 0}/100

Classify risk level (Low/Medium/High/Critical) and provide emergency message.
Respond in JSON format: {{"risk_level": "...", "message": "...", "confidence": 0-1}}"""
        
        response = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.5,
            max_tokens=300
        )
        
        content = response.choices[0].message.content
        try:
            result = json.loads(content)
            return result
        except:
            return {"risk_level": "High", "message": "Emergency detected", "confidence": 0.8}
    except Exception as e:
        logger.error(f"AI classification error: {e}")
        return {"risk_level": "Medium", "message": "System alert", "confidence": 0.5}

@api_router.post("/riders", response_model=Rider)
async def create_rider(input: RiderCreate):
    rider_dict = input.model_dump()
    rider = Rider(**rider_dict)
    doc = rider.model_dump()
    doc['last_update'] = doc['last_update'].isoformat()
    await db.riders.insert_one(doc)
    return rider

@api_router.get("/riders", response_model=List[Rider])
async def get_riders():
    riders = await db.riders.find({}, {"_id": 0}).to_list(1000)
    for rider in riders:
        if isinstance(rider.get('last_update'), str):
            rider['last_update'] = datetime.fromisoformat(rider['last_update'])
    return riders

@api_router.get("/riders/{rider_id}", response_model=Rider)
async def get_rider(rider_id: str):
    rider = await db.riders.find_one({"id": rider_id}, {"_id": 0})
    if not rider:
        raise HTTPException(status_code=404, detail="Rider not found")
    if isinstance(rider.get('last_update'), str):
        rider['last_update'] = datetime.fromisoformat(rider['last_update'])
    return rider

@api_router.put("/riders/{rider_id}/location")
async def update_location(rider_id: str, location: LocationUpdate):
    breadcrumb = {"lat": location.latitude, "lng": location.longitude}
    
    rider = await db.riders.find_one({"id": rider_id})
    if not rider:
        raise HTTPException(status_code=404, detail="Rider not found")
    
    breadcrumbs = rider.get('breadcrumbs', [])
    breadcrumbs.append(breadcrumb)
    if len(breadcrumbs) > 10:
        breadcrumbs = breadcrumbs[-10:]
    
    await db.riders.update_one(
        {"id": rider_id},
        {"$set": {
            "latitude": location.latitude,
            "longitude": location.longitude,
            "breadcrumbs": breadcrumbs,
            "last_update": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    await manager.send_message(rider_id, {
        "type": "location_update",
        "latitude": location.latitude,
        "longitude": location.longitude
    })
    
    return {"status": "success", "breadcrumbs": breadcrumbs}

@api_router.post("/sensor-data")
async def submit_sensor_data(input: SensorDataCreate):
    magnitude = math.sqrt(input.acceleration_x**2 + input.acceleration_y**2 + input.acceleration_z**2)
    
    sensor_dict = input.model_dump()
    sensor_dict['magnitude'] = magnitude
    sensor = SensorData(**sensor_dict)
    doc = sensor.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.sensor_data.insert_one(doc)
    
    CRASH_THRESHOLD = 25.0
    if magnitude > CRASH_THRESHOLD:
        fatigue_record = await db.fatigue_data.find_one(
            {"rider_id": input.rider_id},
            sort=[("timestamp", -1)]
        )
        
        ai_result = await classify_risk_with_ai(
            {"magnitude": magnitude, "latitude": input.latitude, "longitude": input.longitude},
            fatigue_record
        )
        
        nearby = await get_nearby_riders(input.latitude, input.longitude)
        
        emergency = Emergency(
            rider_id=input.rider_id,
            type="crash",
            risk_level=ai_result.get('risk_level', 'High'),
            latitude=input.latitude,
            longitude=input.longitude,
            message=ai_result.get('message', 'Crash detected'),
            nearby_riders=nearby
        )
        
        doc = emergency.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.emergencies.insert_one(doc)
        
        await manager.broadcast_emergency({
            "type": "emergency",
            "data": emergency.model_dump(mode='json')
        }, nearby)
        
        return {"status": "emergency_triggered", "emergency": emergency.model_dump(mode='json')}
    
    return {"status": "success", "magnitude": magnitude}

@api_router.post("/fatigue-data")
async def submit_fatigue_data(input: FatigueDataCreate):
    fatigue_score = min(100, input.work_duration_hours * 10)
    
    fatigue_dict = input.model_dump()
    fatigue_dict['fatigue_score'] = fatigue_score
    fatigue = FatigueData(**fatigue_dict)
    doc = fatigue.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.fatigue_data.insert_one(doc)
    
    FATIGUE_THRESHOLD = 75
    if fatigue_score > FATIGUE_THRESHOLD:
        rider = await db.riders.find_one({"id": input.rider_id})
        if rider:
            ai_result = await classify_risk_with_ai(
                {"magnitude": 0, "latitude": rider['latitude'], "longitude": rider['longitude']},
                {"work_duration_hours": input.work_duration_hours, "fatigue_score": fatigue_score}
            )
            
            nearby = await get_nearby_riders(rider['latitude'], rider['longitude'])
            
            emergency = Emergency(
                rider_id=input.rider_id,
                type="fatigue",
                risk_level=ai_result.get('risk_level', 'Medium'),
                latitude=rider['latitude'],
                longitude=rider['longitude'],
                message=ai_result.get('message', 'High fatigue detected'),
                nearby_riders=nearby
            )
            
            doc = emergency.model_dump()
            doc['timestamp'] = doc['timestamp'].isoformat()
            await db.emergencies.insert_one(doc)
            
            await manager.broadcast_emergency({
                "type": "emergency",
                "data": emergency.model_dump(mode='json')
            }, nearby)
            
            return {"status": "emergency_triggered", "emergency": emergency.model_dump(mode='json')}
    
    return {"status": "success", "fatigue_score": fatigue_score}

@api_router.get("/emergencies", response_model=List[Emergency])
async def get_emergencies():
    emergencies = await db.emergencies.find({}, {"_id": 0}).sort("timestamp", -1).to_list(100)
    for emergency in emergencies:
        if isinstance(emergency.get('timestamp'), str):
            emergency['timestamp'] = datetime.fromisoformat(emergency['timestamp'])
    return emergencies

@api_router.post("/hazards", response_model=Hazard)
async def create_hazard(input: HazardCreate):
    hazard = Hazard(**input.model_dump())
    doc = hazard.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.hazards.insert_one(doc)
    return hazard

@api_router.get("/hazards", response_model=List[Hazard])
async def get_hazards():
    hazards = await db.hazards.find({}, {"_id": 0}).to_list(1000)
    for hazard in hazards:
        if isinstance(hazard.get('timestamp'), str):
            hazard['timestamp'] = datetime.fromisoformat(hazard['timestamp'])
    return hazards

@api_router.websocket("/ws/{rider_id}")
async def websocket_endpoint(websocket: WebSocket, rider_id: str):
    await manager.connect(rider_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get('type') == 'ping':
                await websocket.send_json({"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
    except WebSocketDisconnect:
        manager.disconnect(rider_id)

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
