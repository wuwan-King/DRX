import React from 'react';
import { SimulationMode } from '../types';

interface ControlPanelProps {
  temperature: number;
  setTemperature: (v: number) => void;
  strainRate: number;
  setStrainRate: (v: number) => void;
  initialD0: number;
  setInitialD0: (v: number) => void;
  mode: SimulationMode;
  setMode: (m: SimulationMode) => void;
  reset: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  temperature,
  setTemperature,
  strainRate,
  setStrainRate,
  initialD0,
  setInitialD0,
  mode,
  setMode,
  reset
}) => {
  const isRunning = mode !== SimulationMode.IDLE;

  return (
    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-xl space-y-6">
      <div className="flex justify-between items-center border-b border-slate-700 pb-4">
        <h2 className="text-xl font-bold text-white">模拟控制</h2>
        <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase ${
          mode === SimulationMode.DEFORMATION ? 'bg-red-500 text-white' :
          mode === SimulationMode.STATIC ? 'bg-blue-500 text-white' :
          'bg-slate-600 text-slate-300'
        }`}>
          {mode === SimulationMode.IDLE ? '就绪' : 
           mode === SimulationMode.DEFORMATION ? '变形中' : '静态保持'}
        </span>
      </div>

      {/* Sliders */}
      <div className="space-y-4">
        
        {/* Temperature */}
        <div>
          <label className="flex justify-between text-sm font-medium text-slate-300 mb-1">
            <span>温度 (K)</span>
            <span className="text-emerald-400">{temperature.toFixed(0)} K</span>
          </label>
          <input
            type="range"
            min="900"
            max="1500"
            step="10"
            value={temperature}
            onChange={(e) => setTemperature(Number(e.target.value))}
            className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            disabled={isRunning}
          />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>900K</span>
            <span>1500K</span>
          </div>
        </div>

        {/* Strain Rate */}
        <div>
          <label className="flex justify-between text-sm font-medium text-slate-300 mb-1">
            <span>应变速率 (s⁻¹)</span>
            <span className="text-emerald-400">{strainRate.toFixed(3)} /s</span>
          </label>
          <input
            type="range"
            min="0.001"
            max="2.0"
            step="0.001"
            value={strainRate}
            onChange={(e) => setStrainRate(Number(e.target.value))}
            className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            disabled={mode === SimulationMode.STATIC}
          />
        </div>

        {/* Initial Grain Size */}
        <div>
          <label className="flex justify-between text-sm font-medium text-slate-300 mb-1">
            <span>初始晶粒尺寸 (D₀)</span>
            <span className="text-emerald-400">{initialD0.toFixed(1)} µm</span>
          </label>
          <input
            type="range"
            min="10"
            max="200"
            step="1"
            value={initialD0}
            onChange={(e) => setInitialD0(Number(e.target.value))}
            className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            disabled={isRunning}
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3 pt-4">
        {mode !== SimulationMode.DEFORMATION && (
          <button
            onClick={() => setMode(SimulationMode.DEFORMATION)}
            className="w-full py-3 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold shadow transition-colors flex items-center justify-center gap-2"
          >
            开始变形 (DRX)
          </button>
        )}

        {mode === SimulationMode.DEFORMATION && (
          <button
            onClick={() => setMode(SimulationMode.STATIC)}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold shadow transition-colors"
          >
            停止并保持 (SRX/MDRX)
          </button>
        )}

        <button
          onClick={reset}
          className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg font-bold shadow transition-colors border border-slate-600"
        >
          重置
        </button>
      </div>
      
      <div className="text-xs text-slate-500 leading-relaxed border-t border-slate-700 pt-4">
        <strong>物理说明:</strong> <br/>
        - <b>DRX (动态再结晶):</b> 当应变 &gt; 临界应变 (Ec) 时触发。<br/>
        - <b>SRX (静态再结晶):</b> 若变形停止且之前 DRX 较低时触发。<br/>
        - <b>MDRX (亚动态再结晶):</b> 若变形停止且之前 X_drx &gt; 5% 时触发。
      </div>
    </div>
  );
};