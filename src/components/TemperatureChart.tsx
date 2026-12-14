import React, { useMemo, useState } from 'react';
import { TelemetryDataPoint } from '../types/iot';

interface TemperatureChartProps {
  data: TelemetryDataPoint[];
  deadband?: number;
  maxCompressorWarning?: number;
  chartMode?: 'cabinet' | 'compressor';
  height?: number;
  emptyMessage?: string;
}

export const TemperatureChart: React.FC<TemperatureChartProps> = ({
  data,
  deadband = 1.0,
  maxCompressorWarning = 65.0,
  chartMode = 'cabinet',
  height = 290,
  emptyMessage = 'Menunggu data suhu dari perangkat ESP32...',
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const width = 760;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const filteredData = useMemo(() => {
    if (chartMode === 'compressor') {
      return data.filter((pt) => pt.temp_compressor !== null);
    }
    return data;
  }, [data, chartMode]);

  const { minY, maxY, yTicks } = useMemo(() => {
    if (filteredData.length === 0) {
      return chartMode === 'compressor'
        ? { minY: 20, maxY: 80, yTicks: [20, 35, 50, 65, 80] }
        : { minY: 0, maxY: 12, yTicks: [0, 3, 6, 9, 12] };
    }

    let minVal = Infinity;
    let maxVal = -Infinity;

    if (chartMode === 'compressor') {
      for (const pt of filteredData) {
        const v = pt.temp_compressor ?? 30;
        minVal = Math.min(minVal, v);
        maxVal = Math.max(maxVal, v, maxCompressorWarning);
      }
      const low = Math.floor(Math.min(25, minVal - 3));
      const high = Math.ceil(Math.max(70, maxVal + 4));
      const step = 10;
      const ticks: number[] = [];
      for (let v = Math.floor(low / 10) * 10; v <= high; v += step) {
        ticks.push(v);
      }
      if (ticks[ticks.length - 1] < high) ticks.push(ticks[ticks.length - 1] + step);
      return { minY: ticks[0], maxY: ticks[ticks.length - 1], yTicks: ticks };
    }

    for (const pt of filteredData) {
      minVal = Math.min(
        minVal,
        pt.temperature,
        pt.temp_cabinet_1 ?? pt.temperature,
        pt.temp_cabinet_2 ?? pt.temperature,
        pt.setpoint - deadband
      );
      maxVal = Math.max(
        maxVal,
        pt.temperature,
        pt.temp_cabinet_1 ?? pt.temperature,
        pt.temp_cabinet_2 ?? pt.temperature,
        pt.setpoint + deadband
      );
    }
    const low = Math.floor(Math.min(0, minVal - 0.8));
    const high = Math.ceil(Math.max(10, maxVal + 0.8));
    const span = Math.max(4, high - low);
    const step = span <= 8 ? 2 : span <= 16 ? 3 : 4;
    const ticks: number[] = [];
    for (let v = low; v <= high; v += step) {
      ticks.push(v);
    }
    if (ticks[ticks.length - 1] < high) {
      ticks.push(high);
    }
    return { minY: ticks[0], maxY: ticks[ticks.length - 1], yTicks: ticks };
  }, [filteredData, deadband, chartMode, maxCompressorWarning]);

  const toX = (idx: number) => {
    if (filteredData.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (filteredData.length - 1)) * plotW;
  };

  const toY = (val: number) => {
    const ratio = (val - minY) / Math.max(1, maxY - minY);
    return padTop + plotH - ratio * plotH;
  };

  const primaryPath = useMemo(() => {
    if (filteredData.length === 0) return '';
    return filteredData
      .map((pt, i) => {
        const yVal =
          chartMode === 'compressor' ? (pt.temp_compressor ?? 0) : pt.temperature;
        return `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(yVal).toFixed(1)}`;
      })
      .join(' ');
  }, [filteredData, chartMode, minY, maxY]);

  const cab1Path = useMemo(() => {
    if (chartMode !== 'cabinet' || filteredData.length === 0) return '';
    return filteredData
      .map((pt, i) => {
        const yVal = pt.temp_cabinet_1 ?? pt.temperature;
        return `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(yVal).toFixed(1)}`;
      })
      .join(' ');
  }, [filteredData, chartMode, minY, maxY]);

  const cab2Path = useMemo(() => {
    if (chartMode !== 'cabinet' || filteredData.length === 0) return '';
    if (!filteredData.some((p) => p.temp_cabinet_2 !== null)) return '';
    return filteredData
      .map((pt, i) => {
        const yVal = pt.temp_cabinet_2 ?? pt.temperature;
        return `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(yVal).toFixed(1)}`;
      })
      .join(' ');
  }, [filteredData, chartMode, minY, maxY]);

  const areaPath = useMemo(() => {
    if (filteredData.length < 2) return '';
    const baseY = (padTop + plotH).toFixed(1);
    return `${primaryPath} L ${toX(filteredData.length - 1).toFixed(1)} ${baseY} L ${toX(0).toFixed(1)} ${baseY} Z`;
  }, [filteredData, primaryPath, plotH]);

  const setpointPath = useMemo(() => {
    if (chartMode !== 'cabinet' || filteredData.length === 0) return '';
    return filteredData
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.setpoint).toFixed(1)}`)
      .join(' ');
  }, [filteredData, chartMode, minY, maxY]);

  const deadbandBandPath = useMemo(() => {
    if (chartMode !== 'cabinet' || filteredData.length < 2) return '';
    const upper = filteredData
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.setpoint + deadband).toFixed(1)}`)
      .join(' ');
    const lower = [...filteredData]
      .reverse()
      .map((pt, revIdx) => {
        const i = filteredData.length - 1 - revIdx;
        return `L ${toX(i).toFixed(1)} ${toY(pt.setpoint - deadband).toFixed(1)}`;
      })
      .join(' ');
    return `${upper} ${lower} Z`;
  }, [filteredData, chartMode, deadband, minY, maxY]);

  const xTickIndices = useMemo(() => {
    if (filteredData.length === 0) return [];
    if (filteredData.length <= 5) return filteredData.map((_, i) => i);
    const count = 5;
    const indices: number[] = [];
    for (let k = 0; k < count; k++) {
      indices.push(Math.round((k / (count - 1)) * (filteredData.length - 1)));
    }
    return indices;
  }, [filteredData]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (filteredData.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    if (filteredData.length === 1) {
      setHoverIndex(0);
      return;
    }
    const idx = Math.round(((clamped - padLeft) / plotW) * (filteredData.length - 1));
    setHoverIndex(Math.max(0, Math.min(filteredData.length - 1, idx)));
  };

  if (filteredData.length === 0) {
    return (
      <div
        style={{ minHeight: `${height}px` }}
        className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center"
      >
        <p className="text-sm font-medium text-slate-700">{emptyMessage}</p>
        <p className="mt-1 text-xs text-slate-500">
          Grafik akan otomatis terisi saat payload suhu diterima.
        </p>
      </div>
    );
  }

  const activePoint =
    hoverIndex !== null && hoverIndex < filteredData.length
      ? filteredData[hoverIndex]
      : null;
  const activeX = hoverIndex !== null ? toX(hoverIndex) : 0;
  const activeY = activePoint
    ? toY(
        chartMode === 'compressor'
          ? (activePoint.temp_compressor ?? 0)
          : activePoint.temperature
      )
    : 0;

  return (
    <div className="relative w-full">
      {/* Legend Row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        {chartMode === 'cabinet' ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-5 bg-[#0284C7]" />
              <span>Rata-rata Kulkas</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-4 bg-sky-300" />
              <span>Kulkas 1</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-4 bg-indigo-400" />
              <span>Kulkas 2</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#0A1E3D]" />
              <span>Setpoint</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-4 rounded-xs bg-sky-100 border border-sky-200" />
              <span>Deadband (±{deadband.toFixed(1)}°C)</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-5 bg-amber-600" />
              <span>Suhu Kompresor (°C)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-rose-600" />
              <span>Batas Peringatan ({maxCompressorWarning.toFixed(0)}°C)</span>
            </div>
          </div>
        )}

        {activePoint && (
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-xs text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md">
            <span>
              {new Date(activePoint.timestamp).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
            {chartMode === 'cabinet' ? (
              <>
                <span>
                  K1: {activePoint.temp_cabinet_1 !== null ? `${activePoint.temp_cabinet_1.toFixed(1)}°C` : '—'}
                </span>
                <span>
                  K2: {activePoint.temp_cabinet_2 !== null ? `${activePoint.temp_cabinet_2.toFixed(1)}°C` : '—'}
                </span>
                <span>Setpoint: {activePoint.setpoint.toFixed(1)}°C</span>
              </>
            ) : (
              <>
                <span>
                  Kompresor:{' '}
                  {activePoint.temp_compressor !== null
                    ? `${activePoint.temp_compressor.toFixed(1)}°C`
                    : '—'}
                </span>
                <span>Status: {activePoint.compressor ? 'ON' : 'OFF'}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* SVG Viewport */}
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto cursor-crosshair select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          role="img"
          aria-label="Grafik pemantauan suhu kulkas dan kompresor"
        >
          <defs>
            <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={chartMode === 'compressor' ? '#D97706' : '#0284C7'}
                stopOpacity="0.16"
              />
              <stop
                offset="100%"
                stopColor={chartMode === 'compressor' ? '#D97706' : '#0284C7'}
                stopOpacity="0.01"
              />
            </linearGradient>
          </defs>

          {/* Y Gridlines & Labels */}
          {yTicks.map((tick) => {
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {tick}°C
                </text>
              </g>
            );
          })}

          {/* Cabinet Deadband & Setpoint */}
          {deadbandBandPath && (
            <path d={deadbandBandPath} fill="#E0F2FE" fillOpacity="0.55" />
          )}

          {areaPath && <path d={areaPath} fill="url(#tempAreaGrad)" />}

          {chartMode === 'cabinet' && cab1Path && (
            <path
              d={cab1Path}
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}

          {chartMode === 'cabinet' && cab2Path && (
            <path
              d={cab2Path}
              fill="none"
              stroke="#818CF8"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}

          {setpointPath && (
            <path
              d={setpointPath}
              fill="none"
              stroke="#0A1E3D"
              strokeWidth="1.75"
              strokeDasharray="6 4"
            />
          )}

          {chartMode === 'compressor' && (
            <line
              x1={padLeft}
              y1={toY(maxCompressorWarning)}
              x2={width - padRight}
              y2={toY(maxCompressorWarning)}
              stroke="#DC2626"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
          )}

          {/* Primary Curve */}
          {primaryPath && (
            <path
              d={primaryPath}
              fill="none"
              stroke={chartMode === 'compressor' ? '#D97706' : '#0284C7'}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Latest Point Marker */}
          {filteredData.length > 0 && (
            <circle
              cx={toX(filteredData.length - 1)}
              cy={toY(
                chartMode === 'compressor'
                  ? (filteredData[filteredData.length - 1].temp_compressor ?? 0)
                  : filteredData[filteredData.length - 1].temperature
              )}
              r="4"
              fill={chartMode === 'compressor' ? '#D97706' : '#0284C7'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          )}

          {/* X Axis Labels */}
          {xTickIndices.map((idx) => {
            const pt = filteredData[idx];
            const label = new Date(pt.timestamp).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <text
                key={`${idx}-${pt.timestamp}`}
                x={toX(idx)}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-500 text-[11px] font-mono tabular-nums"
              >
                {label}
              </text>
            );
          })}

          {/* Hover Crosshair */}
          {activePoint && (
            <g>
              <line
                x1={activeX}
                y1={padTop}
                x2={activeX}
                y2={padTop + plotH}
                stroke="#0A1E3D"
                strokeOpacity="0.3"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={activeX}
                cy={activeY}
                r="5.5"
                fill="#0A1E3D"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
