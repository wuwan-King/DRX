import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MaterialState, SimulationMode, HistoryPoint } from './types';
import { ControlPanel } from './components/ControlPanel';
import { Charts } from './components/Charts';
import { 
  calcPeakAndCritical, 
  calcDrxKinetics, 
  calcSrxKinetics, 
  calcMdrxKinetics 
} from './utils/physics';

const DT = 0.05; // Time step in seconds

export default function App() {
  // --- Simulation Parameters ---
  const [temperature, setTemperature] = useState<number>(1273); // 1000 C
  const [strainRate, setStrainRate] = useState<number>(0.1);
  const [initialD0, setInitialD0] = useState<number>(100.0);
  
  // --- Simulation State ---
  const [mode, setMode] = useState<SimulationMode>(SimulationMode.IDLE);
  const [state, setState] = useState<MaterialState>({
    time: 0,
    temperature: 1273,
    strainRate: 0.1,
    currentStrain: 0,
    d0: 100.0,
    staticD0: 100.0,
    dAvg: 100.0,
    dDrx: 100.0,
    dSrx: 100.0,
    dMrx: 100.0,
    xDrx: 0,
    xSrx: 0,
    xMrx: 0,
    criticalStrain: 0,
    peakStrain: 0,
    isMdrxTriggered: false,
    activeMechanism: 'Elastic'
  });

  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const staticTimeRef = useRef(0); // Tracks time spent in static mode

  // --- Reset Function ---
  const handleReset = useCallback(() => {
    setMode(SimulationMode.IDLE);
    staticTimeRef.current = 0;
    const cleanState: MaterialState = {
      time: 0,
      temperature: temperature,
      strainRate: strainRate,
      currentStrain: 0,
      d0: initialD0,
      staticD0: initialD0,
      dAvg: initialD0,
      dDrx: initialD0,
      dSrx: initialD0,
      dMrx: initialD0,
      xDrx: 0,
      xSrx: 0,
      xMrx: 0,
      criticalStrain: 0,
      peakStrain: 0,
      isMdrxTriggered: false,
      activeMechanism: 'Elastic'
    };
    
    // Pre-calculate Ec for display
    const { ep, ec } = calcPeakAndCritical(initialD0, temperature, strainRate);
    cleanState.peakStrain = ep;
    cleanState.criticalStrain = ec;
    
    setState(cleanState);
    setHistory([]);
  }, [temperature, strainRate, initialD0]);

  // Initialize on mount
  useEffect(() => {
    handleReset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Snapshot staticD0 when entering Static Mode ---
  useEffect(() => {
    if (mode === SimulationMode.STATIC) {
      setState(prev => ({
        ...prev,
        staticD0: prev.dAvg // Snapshot current average as starting point for Static
      }));
    }
  }, [mode]);

  // --- Main Simulation Loop ---
  useEffect(() => {
    let intervalId: number;

    if (mode !== SimulationMode.IDLE) {
      intervalId = window.setInterval(() => {
        setState((prev) => {
          const newState = { ...prev };
          newState.time += DT;
          
          // Apply User Inputs (Real-time modification allowed for T and StrainRate in specific modes)
          newState.temperature = temperature;
          
          if (mode === SimulationMode.DEFORMATION) {
             newState.strainRate = strainRate;
             const dEps = strainRate * DT;
             newState.currentStrain += dEps;

             // Update Critical Values based on potentially changing T/Edot
             const { ep, ec } = calcPeakAndCritical(prev.d0, temperature, strainRate);
             newState.peakStrain = ep;
             newState.criticalStrain = ec;

             // Calculate DRX
             const res = calcDrxKinetics(prev.d0, temperature, strainRate, newState.currentStrain, ec);
             newState.xDrx = res.X;
             newState.dDrx = res.dNew;
             
             // Update Average D
             newState.dAvg = (1.0 - res.X) * prev.d0 + res.X * res.dNew;
             newState.activeMechanism = res.X > 0 ? 'DRX' : 'Elastic';

             if (res.X > 0.05) { // MDRX_TRIGGER_PERCENT
                newState.isMdrxTriggered = true;
             }

             // If full recrystallization, reset for next cycle (simplified for single pass)
             if (res.X > 0.99) {
                 newState.d0 = newState.dAvg;
                 newState.currentStrain = 0;
                 newState.xDrx = 0;
                 newState.isMdrxTriggered = false;
                 // In a real multi-pass, we'd reset here, but for this demo, we might just let it ride
             }
             staticTimeRef.current = 0; // Reset static timer
          
          } else if (mode === SimulationMode.STATIC) {
             staticTimeRef.current += DT;
             const timeStatic = staticTimeRef.current;
             
             // Use staticD0 (snapshot) for static calculations
             const d0ForStatic = prev.staticD0;

             // Check previous trigger
             if (prev.isMdrxTriggered) {
                 newState.activeMechanism = 'MDRX';
                 // MDRX Calculation
                 const res = calcMdrxKinetics(d0ForStatic, temperature, strainRate, timeStatic);
                 newState.xMrx = res.X;
                 newState.dMrx = res.dNew;
                 newState.dAvg = (1.0 - res.X) * d0ForStatic + res.X * res.dNew;
             } else {
                 newState.activeMechanism = 'SRX';
                 // SRX Calculation
                 const res = calcSrxKinetics(d0ForStatic, temperature, prev.currentStrain, strainRate, timeStatic);
                 newState.xSrx = res.X;
                 newState.dSrx = res.dNew;
                 newState.dAvg = (1.0 - res.X) * d0ForStatic + res.X * res.dNew;
             }
          }

          // Update History
          setHistory(h => {
              const newHistory = [...h, {
                  time: newState.time,
                  strain: newState.currentStrain,
                  dAvg: newState.dAvg,
                  fraction: Math.max(newState.xDrx, newState.xSrx, newState.xMrx),
                  mechanism: newState.activeMechanism
              }];
              // Keep history manageable
              if (newHistory.length > 500) newHistory.shift();
              return newHistory;
          });

          return newState;
        });
      }, 50); // 50ms refresh rate
    }

    return () => window.clearInterval(intervalId);
  }, [mode, temperature, strainRate, initialD0]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans p-4 md:p-8">
      <header className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row justify-between items-start md:items-end border-b border-slate-700 pb-6">
        <div>
           <h1 className="text-3xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-500">
            TD16 钢微观组织模拟
          </h1>
          <p className="text-slate-400 mt-2">
            实时验证 DRX、SRX 和 MDRX 本构方程。
          </p>
        </div>
        <div className="mt-4 md:mt-0 text-right">
             <div className="text-sm font-mono text-slate-500">
               状态: <span className={mode === SimulationMode.IDLE ? 'text-slate-300' : 'text-green-400 animate-pulse'}>
                 {mode === SimulationMode.IDLE ? '停止' : '运行中'}
               </span>
             </div>
             <div className="text-xs text-slate-600 mt-1">基于提供的 Abaqus Python 逻辑</div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Controls & Stats */}
        <div className="space-y-6">
           <ControlPanel 
             temperature={temperature}
             setTemperature={setTemperature}
             strainRate={strainRate}
             setStrainRate={setStrainRate}
             initialD0={initialD0}
             setInitialD0={setInitialD0}
             mode={mode}
             setMode={setMode}
             reset={handleReset}
           />

           {/* Stats Card */}
           <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
             <h3 className="text-lg font-bold text-white mb-4 border-b border-slate-700 pb-2">实时状态</h3>
             <div className="grid grid-cols-2 gap-y-4 text-sm">
                <div className="text-slate-400">当前时间</div>
                <div className="font-mono text-white text-right">{state.time.toFixed(2)} s</div>

                <div className="text-slate-400">累积应变</div>
                <div className="font-mono text-white text-right">{state.currentStrain.toFixed(3)}</div>

                <div className="text-slate-400">临界应变 (εc)</div>
                <div className="font-mono text-yellow-400 text-right">{state.criticalStrain.toFixed(3)}</div>

                <div className="text-slate-400">平均晶粒尺寸</div>
                <div className="font-mono text-emerald-400 text-right text-lg font-bold">{state.dAvg.toFixed(2)} µm</div>

                <div className="text-slate-400">当前机制</div>
                <div className="font-mono text-blue-400 text-right">{state.activeMechanism}</div>
                
                <div className="text-slate-400">活性分数</div>
                <div className="font-mono text-blue-400 text-right">
                  {(Math.max(state.xDrx, state.xSrx, state.xMrx) * 100).toFixed(1)} %
                </div>
             </div>
           </div>

           {/* Logic Verification Output */}
           <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700/50 text-xs font-mono text-slate-400">
             <p className="mb-2 font-bold text-slate-300">逻辑诊断:</p>
             {state.currentStrain < state.criticalStrain && mode === SimulationMode.DEFORMATION && (
               <span className="text-yellow-500">
                 [等待] 应变 ({state.currentStrain.toFixed(3)}) &lt; 临界值 ({state.criticalStrain.toFixed(3)})。
                 DRX 尚未开始，晶粒尺寸保持 D0。
               </span>
             )}
             {state.currentStrain >= state.criticalStrain && mode === SimulationMode.DEFORMATION && (
               <span className="text-emerald-500">
                 [活跃] 应变 &gt; 临界值。DRX 动力学激活。 
                 D_drx 目标: {state.dDrx.toFixed(1)}µm。
               </span>
             )}
             {mode === SimulationMode.STATIC && (
                <span className="text-blue-400">
                  [静态] 保持中。机制: {state.isMdrxTriggered ? 'MDRX (亚动态再结晶)' : 'SRX (静态再结晶)'}。
                </span>
             )}
           </div>
        </div>

        {/* Right Column: Visualization */}
        <div className="lg:col-span-2">
           <Charts data={history} />
           
           <div className="mt-6 p-4 bg-slate-800 rounded-xl border border-slate-700">
             <h4 className="text-md font-bold text-slate-200 mb-2">方程验证说明</h4>
             <ul className="list-disc list-inside text-sm text-slate-400 space-y-1">
               <li>修正单位错误：Python 脚本提供了能量 (J/mol) 但将其作为温度 (K) 处理。已将所有 DRX 指数除以气体常数 R (8.314)。</li>
               <li>添加了 <b>staticD0</b> 快照逻辑，以确保 SRX/MDRX 从变形结束时的晶粒尺寸开始，而不是初始 D0。</li>
               <li>晶粒尺寸仅在应变 &gt; 临界应变时才会变化。</li>
             </ul>
           </div>
        </div>

      </main>
    </div>
  );
}