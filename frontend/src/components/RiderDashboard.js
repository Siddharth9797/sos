import { useEffect, useState } from 'react';
import axios from 'axios';
import { Bell, AlertTriangle, Radio, Activity } from 'lucide-react';
import { useRiderStore } from '../store/riderStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function RiderDashboard() {
  const { currentRider, setCurrentRider, isSimulating, setIsSimulating, addEmergency } = useRiderStore();
  const [acceleration, setAcceleration] = useState({ x: 0, y: 0, z: 0, magnitude: 0 });
  const [fatigueScore, setFatigueScore] = useState(0);
  const [workDuration, setWorkDuration] = useState(0);
  const [simulationInterval, setSimulationInterval] = useState(null);
  
  const { isConnected, messages } = useWebSocket(currentRider?.id);

  useEffect(() => {
    messages.forEach(msg => {
      if (msg.type === 'emergency') {
        addEmergency(msg.data);
        toast.error(`EMERGENCY ALERT: ${msg.data.message}`, {
          duration: 10000,
        });
      }
    });
  }, [messages, addEmergency]);

  useEffect(() => {
    const initRider = async () => {
      try {
        const response = await axios.get(`${API}/riders`);
        if (response.data.length > 0) {
          setCurrentRider(response.data[0]);
        } else {
          const newRider = await axios.post(`${API}/riders`, {
            name: "Rider Demo",
            phone: "+1234567890",
            latitude: 28.6139,
            longitude: 77.2090
          });
          setCurrentRider(newRider.data);
        }
      } catch (error) {
        console.error('Error initializing rider:', error);
      }
    };
    
    if (!currentRider) {
      initRider();
    }
  }, [currentRider, setCurrentRider]);

  const startSimulation = () => {
    if (!currentRider) return;
    
    setIsSimulating(true);
    toast.success('Ride simulation started');
    
    const interval = setInterval(async () => {
      const baseAccel = 9.8;
      const randomSpike = Math.random() > 0.95 ? Math.random() * 20 : 0;
      const ax = (Math.random() - 0.5) * 2 + randomSpike;
      const ay = (Math.random() - 0.5) * 2;
      const az = baseAccel + (Math.random() - 0.5) * 1;
      const mag = Math.sqrt(ax * ax + ay * ay + az * az);
      
      setAcceleration({ x: ax, y: ay, z: az, magnitude: mag });
      
      const newLat = currentRider.latitude + (Math.random() - 0.5) * 0.001;
      const newLng = currentRider.longitude + (Math.random() - 0.5) * 0.001;
      
      try {
        await axios.put(`${API}/riders/${currentRider.id}/location`, {
          latitude: newLat,
          longitude: newLng
        });
        
        const sensorResponse = await axios.post(`${API}/sensor-data`, {
          rider_id: currentRider.id,
          acceleration_x: ax,
          acceleration_y: ay,
          acceleration_z: az,
          latitude: newLat,
          longitude: newLng
        });
        
        if (sensorResponse.data.status === 'emergency_triggered') {
          toast.error('CRASH DETECTED!', {
            duration: 10000,
          });
        }
        
        setCurrentRider({ ...currentRider, latitude: newLat, longitude: newLng });
      } catch (error) {
        console.error('Simulation error:', error);
      }
      
      setWorkDuration(prev => {
        const newDuration = prev + 0.1;
        const newFatigue = Math.min(100, newDuration * 10);
        setFatigueScore(newFatigue);
        
        if (newFatigue > 75 && Math.random() > 0.9) {
          axios.post(`${API}/fatigue-data`, {
            rider_id: currentRider.id,
            work_duration_hours: newDuration
          }).then(response => {
            if (response.data.status === 'emergency_triggered') {
              toast.error('HIGH FATIGUE ALERT!', {
                duration: 10000,
              });
            }
          }).catch(err => console.error('Fatigue error:', err));
        }
        
        return newDuration;
      });
    }, 2000);
    
    setSimulationInterval(interval);
  };

  const stopSimulation = () => {
    if (simulationInterval) {
      clearInterval(simulationInterval);
      setSimulationInterval(null);
    }
    setIsSimulating(false);
    toast.info('Ride simulation stopped');
  };

  const getRiskColor = () => {
    if (acceleration.magnitude > 25) return 'text-red-500';
    if (acceleration.magnitude > 15) return 'text-amber-400';
    return 'text-emerald-400';
  };

  const getFatigueColor = () => {
    if (fatigueScore > 75) return 'bg-red-600';
    if (fatigueScore > 50) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  if (!currentRider) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="font-mono text-zinc-500">INITIALIZING SYSTEM...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-zinc-900/80 backdrop-blur-md border border-zinc-800 p-6 rounded-sm tactical-border">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-heading font-bold text-2xl uppercase tracking-tight text-zinc-50">
              {currentRider.name}
            </h2>
            <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">ID: {currentRider.id.slice(0, 8)}</p>
          </div>
          <div className="flex items-center gap-2">
            <Radio className={`h-4 w-4 ${isConnected ? 'text-emerald-400' : 'text-red-500'}`} />
            <span className="font-mono text-xs uppercase text-zinc-400">
              {isConnected ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>
        
        <div className="flex gap-4">
          {!isSimulating ? (
            <button
              data-testid="start-simulation-btn"
              onClick={startSimulation}
              className="bg-orange-600 hover:bg-orange-500 text-white font-heading font-bold uppercase tracking-wider px-6 py-3 rounded-sm transition-all active:scale-95 glow-orange"
            >
              START RIDE
            </button>
          ) : (
            <button
              data-testid="stop-simulation-btn"
              onClick={stopSimulation}
              className="bg-red-600 hover:bg-red-500 text-white font-heading font-bold uppercase tracking-wider px-6 py-3 rounded-sm transition-all active:scale-95"
            >
              STOP RIDE
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div data-testid="acceleration-card" className="bg-zinc-900/80 backdrop-blur-md border border-zinc-800 p-6 rounded-sm">
          <div className="flex items-center gap-3 mb-4">
            <Activity className="h-5 w-5 text-orange-500" />
            <h3 className="font-heading font-semibold text-lg uppercase tracking-tight text-zinc-50">
              ACCELERATION
            </h3>
          </div>
          <div className="space-y-2">
            <div className="font-mono text-sm text-zinc-400">
              X: <span className="text-zinc-200">{acceleration.x.toFixed(2)}</span> m/s²
            </div>
            <div className="font-mono text-sm text-zinc-400">
              Y: <span className="text-zinc-200">{acceleration.y.toFixed(2)}</span> m/s²
            </div>
            <div className="font-mono text-sm text-zinc-400">
              Z: <span className="text-zinc-200">{acceleration.z.toFixed(2)}</span> m/s²
            </div>
            <div className="pt-2 border-t border-zinc-800">
              <div className="font-mono text-sm text-zinc-400">
                MAGNITUDE: <span className={`font-bold text-lg ${getRiskColor()}`}>
                  {acceleration.magnitude.toFixed(2)}
                </span> m/s²
              </div>
            </div>
          </div>
        </div>

        <div data-testid="fatigue-card" className="bg-zinc-900/80 backdrop-blur-md border border-zinc-800 p-6 rounded-sm">
          <div className="flex items-center gap-3 mb-4">
            <Bell className="h-5 w-5 text-orange-500" />
            <h3 className="font-heading font-semibold text-lg uppercase tracking-tight text-zinc-50">
              FATIGUE STATUS
            </h3>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between mb-2">
                <span className="font-mono text-xs uppercase text-zinc-400">SCORE</span>
                <span className="font-heading font-bold text-zinc-50">{fatigueScore.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-zinc-800 rounded-sm h-3 overflow-hidden">
                <div
                  className={`h-full transition-all ${getFatigueColor()}`}
                  style={{ width: `${fatigueScore}%` }}
                />
              </div>
            </div>
            <div className="font-mono text-sm text-zinc-400">
              DURATION: <span className="text-zinc-200">{workDuration.toFixed(1)}</span> hrs
            </div>
            {fatigueScore > 75 && (
              <div className="flex items-center gap-2 p-3 bg-red-950/50 border border-red-900 rounded-sm">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                <span className="font-mono text-xs text-red-400">HIGH FATIGUE WARNING</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
