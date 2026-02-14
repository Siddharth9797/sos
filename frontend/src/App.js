import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from 'sonner';
import RiderDashboard from "./components/RiderDashboard";
import MapView from "./components/MapView";
import EmergencyAlert from "./components/EmergencyAlert";
import { Radio, Map, AlertTriangle } from 'lucide-react';

function Home() {
  return (
    <div className="min-h-screen bg-zinc-950 p-4 md:p-6 lg:p-8">
      <div className="max-w-[1800px] mx-auto">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-heading font-bold text-4xl md:text-5xl tracking-tight uppercase text-zinc-50">
                GIG RIDER SOS
              </h1>
              <p className="font-mono text-xs uppercase tracking-widest text-zinc-500 mt-2">
                MESH NETWORK - EMERGENCY DETECTION SYSTEM
              </p>
            </div>
            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm">
                <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
                <span className="font-mono text-xs text-zinc-400">SYSTEM ACTIVE</span>
              </div>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 xl:col-span-9 h-[50vh] lg:h-[80vh]">
            <MapView />
          </div>
          
          <div className="lg:col-span-4 xl:col-span-3 space-y-4">
            <RiderDashboard />
            
            <div className="bg-zinc-900/80 backdrop-blur-md border border-zinc-800 p-6 rounded-sm tactical-border">
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="h-5 w-5 text-orange-500" />
                <h3 className="font-heading font-semibold text-lg uppercase tracking-tight text-zinc-50">
                  SYSTEM INFO
                </h3>
              </div>
              <div className="space-y-2 font-mono text-xs text-zinc-400">
                <div className="flex items-center gap-2">
                  <Map className="h-3 w-3" />
                  <span>Mesh radius: 1.0 km</span>
                </div>
                <div className="flex items-center gap-2">
                  <Radio className="h-3 w-3" />
                  <span>Real-time WebSocket</span>
                </div>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-3 w-3" />
                  <span>AI-powered detection</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <EmergencyAlert />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#18181b',
            color: '#fafafa',
            border: '1px solid #27272a',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '12px'
          },
        }}
      />
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
