import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { HistoryPoint } from '../types';

interface ChartsProps {
  data: HistoryPoint[];
}

export const Charts: React.FC<ChartsProps> = ({ data }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
      {/* Grain Size Evolution */}
      <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-lg">
        <h3 className="text-lg font-semibold mb-4 text-emerald-400">平均晶粒尺寸演变</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis 
                dataKey="time" 
                stroke="#94a3b8" 
                label={{ value: '时间 (s)', position: 'insideBottomRight', offset: -5, fill: '#94a3b8' }}
              />
              <YAxis 
                stroke="#94a3b8" 
                label={{ value: '尺寸 (µm)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f1f5f9' }}
                itemStyle={{ color: '#f1f5f9' }}
                labelFormatter={(v) => `时间: ${Number(v).toFixed(2)}s`}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="dAvg" 
                stroke="#34d399" 
                strokeWidth={3} 
                dot={false} 
                name="平均晶粒尺寸"
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recrystallization Fraction */}
      <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-lg">
        <h3 className="text-lg font-semibold mb-4 text-blue-400">再结晶动力学 (X)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis 
                dataKey="time" 
                stroke="#94a3b8" 
                label={{ value: '时间 (s)', position: 'insideBottomRight', offset: -5, fill: '#94a3b8' }}
              />
              <YAxis 
                stroke="#94a3b8" 
                domain={[0, 1]}
                label={{ value: '分数 (X)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }}
              />
              <Tooltip 
                 contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f1f5f9' }}
                 labelFormatter={(v) => `时间: ${Number(v).toFixed(2)}s`}
              />
              <Legend />
              <Area 
                type="monotone" 
                dataKey="fraction" 
                stroke="#60a5fa" 
                fill="#3b82f6" 
                fillOpacity={0.3} 
                name="再结晶分数"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};