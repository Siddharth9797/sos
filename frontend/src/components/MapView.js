import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import { useRiderStore } from '../store/riderStore';
import 'leaflet/dist/leaflet.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

const riderIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const emergencyIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const hazardIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

export default function MapView() {
  const { currentRider, riders, emergencies, hazards, setRiders, setEmergencies, setHazards } = useRiderStore();
  const [center, setCenter] = useState([28.6139, 77.2090]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [ridersRes, emergenciesRes, hazardsRes] = await Promise.all([
          axios.get(`${API}/riders`),
          axios.get(`${API}/emergencies`),
          axios.get(`${API}/hazards`)
        ]);
        setRiders(ridersRes.data);
        setEmergencies(emergenciesRes.data);
        setHazards(hazardsRes.data);
      } catch (error) {
        console.error('Error fetching map data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [setRiders, setEmergencies, setHazards]);

  useEffect(() => {
    if (currentRider) {
      setCenter([currentRider.latitude, currentRider.longitude]);
    }
  }, [currentRider]);

  return (
    <div data-testid="map-container" className="h-full w-full bg-zinc-950 border border-zinc-800 rounded-sm overflow-hidden tactical-border">
      <MapContainer
        center={center}
        zoom={14}
        style={{ height: '100%', width: '100%', background: '#18181b' }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        
        <MapUpdater center={center} />
        
        {currentRider && (
          <>
            <Marker
              position={[currentRider.latitude, currentRider.longitude]}
              icon={riderIcon}
            >
              <Popup>
                <div className="font-mono text-xs">
                  <div className="font-bold">{currentRider.name}</div>
                  <div>Status: {currentRider.status}</div>
                </div>
              </Popup>
            </Marker>
            
            <Circle
              center={[currentRider.latitude, currentRider.longitude]}
              radius={1000}
              pathOptions={{
                color: '#f97316',
                fillColor: '#f97316',
                fillOpacity: 0.1,
                weight: 2,
                dashArray: '10, 10'
              }}
            />
            
            {currentRider.breadcrumbs && currentRider.breadcrumbs.length > 0 && (
              <Polyline
                positions={currentRider.breadcrumbs.map(b => [b.lat, b.lng])}
                pathOptions={{
                  color: '#10b981',
                  weight: 3,
                  opacity: 0.7
                }}
              />
            )}
          </>
        )}
        
        {riders.filter(r => r.id !== currentRider?.id).map(rider => (
          <Marker
            key={rider.id}
            position={[rider.latitude, rider.longitude]}
            icon={riderIcon}
          >
            <Popup>
              <div className="font-mono text-xs">
                <div className="font-bold">{rider.name}</div>
                <div>Status: {rider.status}</div>
              </div>
            </Popup>
          </Marker>
        ))}
        
        {emergencies.map(emergency => (
          <Marker
            key={emergency.id}
            position={[emergency.latitude, emergency.longitude]}
            icon={emergencyIcon}
          >
            <Popup>
              <div className="font-mono text-xs">
                <div className="font-bold text-red-600">EMERGENCY</div>
                <div>Type: {emergency.type}</div>
                <div>Risk: {emergency.risk_level}</div>
                <div>{emergency.message}</div>
              </div>
            </Popup>
          </Marker>
        ))}
        
        {hazards.map(hazard => (
          <Marker
            key={hazard.id}
            position={[hazard.latitude, hazard.longitude]}
            icon={hazardIcon}
          >
            <Popup>
              <div className="font-mono text-xs">
                <div className="font-bold text-orange-600">HAZARD</div>
                <div>Type: {hazard.type}</div>
                <div>Severity: {hazard.severity}</div>
                <div>{hazard.description}</div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
