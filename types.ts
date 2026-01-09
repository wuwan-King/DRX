export enum SimulationMode {
  IDLE = 'IDLE',
  DEFORMATION = 'DEFORMATION', // DRX
  STATIC = 'STATIC',           // SRX or MDRX
}

export interface MaterialState {
  time: number;
  temperature: number; // Kelvin
  strainRate: number;
  currentStrain: number; // Accumulated strain in current pass
  
  // Grain Sizes (microns)
  d0: number; // Initial/Reference grain size (Start of Pass)
  staticD0: number; // Reference grain size for Static mode (End of Pass)
  dAvg: number; // Current Average
  dDrx: number; // Target DRX size
  dSrx: number; // Target SRX size
  dMrx: number; // Target MDRX size

  // Fractions (0.0 - 1.0)
  xDrx: number;
  xSrx: number;
  xMrx: number;

  // Key Thresholds
  criticalStrain: number; // Ec
  peakStrain: number; // Ep
  isMdrxTriggered: boolean; // If DRX > 5% in previous pass
  
  activeMechanism: 'Elastic' | 'DRX' | 'SRX' | 'MDRX';
}

export interface HistoryPoint {
  time: number;
  strain: number;
  dAvg: number;
  fraction: number; // Of the active mechanism
  mechanism: string;
}