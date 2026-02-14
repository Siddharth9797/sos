import { useEffect } from 'react';
import { AlertTriangle, X, Users } from 'lucide-react';
import { useRiderStore } from '../store/riderStore';
import { motion, AnimatePresence } from 'framer-motion';

export default function EmergencyAlert() {
  const { emergencies } = useRiderStore();
  const activeEmergencies = emergencies.filter(e => e.status === 'active').slice(0, 3);

  const getRiskColor = (level) => {
    switch(level.toLowerCase()) {
      case 'critical': return 'border-red-600 bg-red-950/90';
      case 'high': return 'border-red-500 bg-red-950/80';
      case 'medium': return 'border-amber-500 bg-amber-950/80';
      default: return 'border-orange-500 bg-orange-950/80';
    }
  };

  if (activeEmergencies.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 max-w-md space-y-2 z-50">
      <AnimatePresence>
        {activeEmergencies.map((emergency) => (
          <motion.div
            key={emergency.id}
            initial={{ opacity: 0, x: 100, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.9 }}
            transition={{ duration: 0.3 }}
            data-testid="emergency-alert"
            className={`${getRiskColor(emergency.risk_level)} backdrop-blur-md border-2 p-4 rounded-sm shadow-2xl alert-pulse`}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-red-400 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="font-heading font-bold text-lg uppercase text-white">
                  EMERGENCY ALERT
                </h3>
                <p className="font-mono text-sm text-zinc-200 mt-1">
                  {emergency.message}
                </p>
                <div className="flex items-center gap-4 mt-3 text-xs">
                  <div className="font-mono text-zinc-400">
                    TYPE: <span className="text-white uppercase">{emergency.type}</span>
                  </div>
                  <div className="font-mono text-zinc-400">
                    RISK: <span className="text-red-400 uppercase font-bold">{emergency.risk_level}</span>
                  </div>
                </div>
                {emergency.nearby_riders.length > 0 && (
                  <div className="flex items-center gap-2 mt-2 text-xs font-mono text-zinc-400">
                    <Users className="h-3 w-3" />
                    <span>{emergency.nearby_riders.length} nearby responders alerted</span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
