import { MaterialState, SimulationMode } from '../types';

const R_GAS = 8.314;

// Constraints
const D_MIN_LIMIT = 2.0;
const D_MAX_LIMIT = 150.0;
const MIN_STRAIN_RATE = 1e-2;
const MDRX_TRIGGER_PERCENT = 0.05;

/**
 * Calculates Peak and Critical Strain
 * Formula: eps_p = 9.86e-4 * d0^0.203 * edot^0.225 * exp(53069 / (R*T))
 */
export const calcPeakAndCritical = (d0: number, T_K: number, edot: number) => {
  const edotSafe = Math.max(edot, 1e-3);
  // FIX: Divided 53069 by R_GAS. The original script had Q (J/mol) but treated it as T (K).
  const ep = 9.86e-4 * Math.pow(d0, 0.203) * Math.pow(edotSafe, 0.225) * Math.exp(53069.0 / (R_GAS * T_K));
  
  // Clip ec to reasonable bounds to prevent runaway physics
  const ec = Math.min(Math.max(0.8 * ep, 0.05), 0.8);
  return { ep, ec };
};

/**
 * Dynamic Recrystallization (DRX)
 */
export const calcDrxKinetics = (
  d0: number, 
  T_K: number, 
  edot: number, 
  strainAcc: number, 
  ec: number
) => {
  const edotSafe = Math.max(edot, 1e-3);
  let X = 0.0;
  let dNew = d0;

  if (strainAcc > ec) {
    // 1. Kinetics Fraction
    // e05 = 4.82e-3 * d0^0.194 * edot^0.228 * exp(51071 / (R*T))
    // FIX: Divided 51071 by R_GAS
    const e05 = 4.82e-3 * Math.pow(d0, 0.194) * Math.pow(edotSafe, 0.228) * Math.exp(51071.0 / (R_GAS * T_K));
    
    const val = (strainAcc - ec) / Math.max(e05, 1e-9);
    const term = -2.23 * Math.pow(Math.max(val, 0), 1.48);
    X = 1.0 - Math.exp(Math.max(term, -100.0));
    X = Math.min(Math.max(X, 0.0), 1.0);

    // 2. Grain Size D_drx
    // Formula: 5.1e4 * d0^-0.182 * edot^-0.119 * exp(-69837 / (R*T))
    // FIX: Divided 69837 by R_GAS
    const dCalc = 5.1e4 * Math.pow(d0, -0.182) * Math.pow(edotSafe, -0.119) * Math.exp(-69837.0 / (R_GAS * T_K));

    // Force refinement check (from user script logic)
    // If calculated grain is larger than initial, clamp it (or allow slight growth 5%)
    dNew = dCalc < d0 ? dCalc : Math.min(dCalc, d0 * 1.05);
  }

  dNew = Math.min(Math.max(dNew, D_MIN_LIMIT), D_MAX_LIMIT);
  return { X, dNew };
};

/**
 * Static Recrystallization (SRX)
 */
export const calcSrxKinetics = (
  d0: number, 
  T_K: number, 
  epsPass: number, 
  edotMem: number, 
  timeStatic: number
) => {
  const edotSafe = Math.max(edotMem, 1e-3);
  // Fix: User noted issues with small strains. Enforce min effective strain for grain calc.
  const epsForGrain = Math.max(epsPass, 0.15); 
  const epsSafeTime = Math.max(epsPass, 0.001);

  // t0.5 Calculation
  // This equation already had R_GAS in the provided script, so it was likely correct.
  const t05 = 7.87e-19 * Math.pow(epsSafeTime, -4.67) * Math.pow(edotSafe, -0.13) * 
              Math.pow(d0, 1.75) * Math.exp(278006.0 / (R_GAS * T_K)); 
  
  const safeT05 = Math.max(t05, 1e-5);
  const ratio = timeStatic / safeT05;
  const term = -0.693 * Math.pow(ratio, 0.5);
  
  let X = 1.0 - Math.exp(Math.max(term, -100.0));
  X = Math.min(Math.max(X, 0.0), 1.0);

  // D_srx Calculation
  // 82.4 * d0^0.061 * eps^-0.547 * edot^-0.178 * exp(24807 / RT)
  const dCalc = 82.4 * Math.pow(d0, 0.061) * Math.pow(epsForGrain, -0.547) * 
                Math.pow(edotSafe, -0.178) * Math.exp(24807.479 / (R_GAS * T_K));

  // Limit growth to 10%
  let dNew = dCalc < d0 ? dCalc : Math.min(dCalc, d0 * 1.1);
  dNew = Math.min(Math.max(dNew, D_MIN_LIMIT), D_MAX_LIMIT);

  return { X, dNew };
};

/**
 * Metadynamic Recrystallization (MDRX)
 */
export const calcMdrxKinetics = (
  d0: number, 
  T_K: number, 
  edotMem: number, 
  timeStatic: number
) => {
  const edotSafe = Math.max(edotMem, 1e-3);

  // t0.5
  // 3.90e-9 * edot^-0.691 * d0^0.186 * exp(191305 / RT)
  const t05 = 3.90e-9 * Math.pow(edotSafe, -0.691) * Math.pow(d0, 0.186) * 
              Math.exp(191305.14 / (R_GAS * T_K));
  
  const safeT05 = Math.max(t05, 1e-5);
  const ratio = timeStatic / safeT05;
  const term = -0.693 * Math.pow(ratio, 0.65);
  
  let X = 1.0 - Math.exp(Math.max(term, -100.0));
  X = Math.min(Math.max(X, 0.0), 1.0);

  // D_mrx
  // 126.0 * d0^0.296 * edot^-0.140 * exp(32198 / RT)
  const dCalc = 126.0 * Math.pow(d0, 0.296) * Math.pow(edotSafe, -0.140) * 
                Math.exp(32198.0 / (R_GAS * T_K));

  // Limit growth to 10%
  let dNew = dCalc < d0 ? dCalc : Math.min(dCalc, d0 * 1.1);
  dNew = Math.min(Math.max(dNew, D_MIN_LIMIT), D_MAX_LIMIT);

  return { X, dNew };
};

// Removed stepSimulation as logic is moved to App.tsx for better React state control