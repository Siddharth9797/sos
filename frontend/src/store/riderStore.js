import { create } from 'zustand';

export const useRiderStore = create((set) => ({
  currentRider: null,
  riders: [],
  emergencies: [],
  hazards: [],
  isSimulating: false,
  
  setCurrentRider: (rider) => set({ currentRider: rider }),
  setRiders: (riders) => set({ riders }),
  addEmergency: (emergency) => set((state) => ({ 
    emergencies: [emergency, ...state.emergencies] 
  })),
  setEmergencies: (emergencies) => set({ emergencies }),
  setHazards: (hazards) => set({ hazards }),
  setIsSimulating: (isSimulating) => set({ isSimulating }),
  
  reset: () => set({
    currentRider: null,
    riders: [],
    emergencies: [],
    hazards: [],
    isSimulating: false
  })
}));
