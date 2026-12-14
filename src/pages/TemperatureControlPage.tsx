import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Minus,
  Plus,
  Send,
  SlidersHorizontal,
  Thermometer,
} from 'lucide-react';
import { ConfirmSetpointModal } from '../components/ConfirmSetpointModal';
import {
  Esp32TelemetryPayload,
  OperationMode,
  SystemSettings,
  ThermalCondition,
} from '../types/iot';

interface TemperatureControlPageProps {
  mode: OperationMode;
  isConnected: boolean;
  telemetry: Esp32TelemetryPayload | null;
  condition: ThermalCondition;
  settings: SystemSettings;
  onApplySetpoint: (newSetpoint: number) => Promise<{ ok: boolean; error?: string }>;
}

const MIN_SETPOINT = 0;
const MAX_SETPOINT = 10;

export const TemperatureControlPage: React.FC<TemperatureControlPageProps> = ({
  mode,
  isConnected,
  telemetry,
  condition,
  settings,
  onApplySetpoint,
}) => {
  const activeSetpoint =
    telemetry?.setpoint ?? settings.defaultSetpoint;

  const [draftSetpoint, setDraftSetpoint] = useState<number>(activeSetpoint);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setDraftSetpoint(activeSetpoint);
  }, [activeSetpoint]);

  const clampSetpoint = (val: number) => {
    const clamped = Math.max(MIN_SETPOINT, Math.min(MAX_SETPOINT, val));
    return Number(clamped.toFixed(1));
  };

  const handleDecrease = () => {
    setFeedback(null);
    setDraftSetpoint((prev) => clampSetpoint(prev - 0.5));
  };

  const handleIncrease = () => {
    setFeedback(null);
    setDraftSetpoint((prev) => clampSetpoint(prev + 0.5));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const parsed = parseFloat(e.target.value);
    if (Number.isNaN(parsed)) {
      setDraftSetpoint(0);
      return;
    }
    setDraftSetpoint(clampSetpoint(parsed));
  };

  const handleOpenConfirm = () => {
    setFeedback(null);
    setConfirmOpen(true);
  };

  const handleConfirmApply = async () => {
    setIsSending(true);
    const result = await onApplySetpoint(draftSetpoint);
    setIsSending(false);
    setConfirmOpen(false);

    if (result.ok) {
      setFeedback({
        type: 'success',
        message:
          mode === 'demo'
            ? `Setpoint ${draftSetpoint.toFixed(1)}°C berhasil diterapkan ke simulator ESP32.`
            : `Setpoint ${draftSetpoint.toFixed(1)}°C berhasil dikirim ke ESP32.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'Gagal mengirim setpoint ke perangkat ESP32.',
      });
    }
  };

  const hasValidSensor =
    isConnected &&
    telemetry !== null &&
    telemetry.esp32_status === 'online' &&
    telemetry.sensor_status === 'connected';

  const actualTemp = hasValidSensor && telemetry ? telemetry.temperature : null;
  const fuzzyError =
    actualTemp !== null ? actualTemp - activeSetpoint : null;

  const isDirty = Math.abs(draftSetpoint - activeSetpoint) >= 0.05;

  return (
    <div className="space-y-6">
      {/* Side-by-side Actual vs Setpoint Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Setpoint Control Panel */}
        <section
          aria-labelledby="control-panel-heading"
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="control-panel-heading"
                className="text-base font-semibold text-[#0A1E3D]"
              >
                Pengaturan Setpoint Suhu
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rentang yang diizinkan: 0.0°C hingga 10.0°C (Default: 4.0°C)
              </p>
            </div>
            <SlidersHorizontal className="h-5 w-5 text-sky-600 shrink-0" />
          </div>

          {/* Numeric Stepper + Range Slider */}
          <div className="mt-6 space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <button
                type="button"
                onClick={handleDecrease}
                disabled={draftSetpoint <= MIN_SETPOINT}
                aria-label="Decrease setpoint"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-[#0A1E3D] hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                <Minus className="h-4 w-4" />
                <span>Decrease</span>
              </button>

              <div className="flex flex-col items-center">
                <label
                  htmlFor="setpoint-input"
                  className="text-xs font-medium text-slate-500"
                >
                  Target Setpoint (°C)
                </label>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <input
                    id="setpoint-input"
                    type="number"
                    min={MIN_SETPOINT}
                    max={MAX_SETPOINT}
                    step={0.5}
                    value={draftSetpoint}
                    onChange={handleInputChange}
                    className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-center font-mono text-3xl font-semibold tabular-nums text-[#0A1E3D] focus:border-sky-600 focus:outline-none"
                  />
                  <span className="font-mono text-lg font-medium text-slate-500">
                    °C
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleIncrease}
                disabled={draftSetpoint >= MAX_SETPOINT}
                aria-label="Increase setpoint"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-[#0A1E3D] hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Increase</span>
              </button>
            </div>

            {/* Precision Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-500 tabular-nums">
                <span>0.0 °C</span>
                <span>Default: {settings.defaultSetpoint.toFixed(1)} °C</span>
                <span>10.0 °C</span>
              </div>
              <input
                type="range"
                min={MIN_SETPOINT}
                max={MAX_SETPOINT}
                step={0.5}
                value={draftSetpoint}
                onChange={handleInputChange}
                aria-label="Slider setpoint suhu"
                className="w-full accent-[#0A1E3D] cursor-pointer"
              />
            </div>

            {/* Quick Presets & Apply Action */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Preset cepat:</span>
                {[2.0, 4.0, 6.0, 8.0].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      setDraftSetpoint(val);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-xs font-mono tabular-nums transition-colors ${
                      Math.abs(draftSetpoint - val) < 0.05
                        ? 'border-sky-600 bg-sky-50 text-sky-800 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {val.toFixed(1)}°C
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleOpenConfirm}
                disabled={mode === 'live' && !isConnected}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0A1E3D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112d57] disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>Apply Setpoint</span>
              </button>
            </div>

            {mode === 'live' && !isConnected && (
              <p className="text-xs text-rose-700">
                Pengiriman setpoint dinonaktifkan sementara karena koneksi ke ESP32 terputus.
              </p>
            )}

            {feedback && (
              <div
                role="status"
                className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{feedback.message}</span>
              </div>
            )}
          </div>
        </section>

        {/* Right: Side-by-side Comparison & Fuzzy Control Context */}
        <section
          aria-labelledby="fuzzy-monitor-heading"
          className="lg:col-span-5 space-y-6"
        >
          {/* Side-by-Side Actual vs Setpoint */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2
                id="fuzzy-monitor-heading"
                className="text-base font-semibold text-[#0A1E3D]"
              >
                Perbandingan Suhu Aktual & Setpoint
              </h2>
              <Thermometer className="h-5 w-5 text-sky-600" />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-500">Suhu Aktual</div>
                <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#0A1E3D]">
                  {actualTemp !== null ? `${actualTemp.toFixed(1)}°C` : '—'}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Pembacaan DS18B20
                </div>
              </div>

              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-4">
                <div className="text-xs text-sky-800">Setpoint Aktif</div>
                <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-sky-700">
                  {isConnected || mode === 'demo'
                    ? `${activeSetpoint.toFixed(1)}°C`
                    : '—'}
                </div>
                <div className="mt-1 text-xs text-sky-700/80">
                  Target pada ESP32
                </div>
              </div>
            </div>

            <dl className="mt-5 divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Status Kontrol Suhu</dt>
                <dd className="font-semibold text-[#0A1E3D]">{condition}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Error (Aktual − Setpoint)</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">
                  {fuzzyError !== null
                    ? `${fuzzyError >= 0 ? '+' : ''}${fuzzyError.toFixed(2)} °C`
                    : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Deadband Histeresis</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">
                  ±{settings.deadband.toFixed(1)} °C
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Aktuator (Kompresor)</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {isConnected && telemetry !== null
                    ? telemetry.compressor
                      ? 'ON'
                      : 'OFF'
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>

          {/* ESP32 Fuzzy Logic Architecture Notice */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0A1E3D] text-white">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#0A1E3D]">
                  Arsitektur Pengendalian Logika Fuzzy
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Pengambilan keputusan ON/OFF kompresor berbasis logika fuzzy dijalankan sepenuhnya di dalam mikrokontroler ESP32 menggunakan input selisih suhu (<span className="font-mono">Error = Suhu Aktual − Setpoint</span>) dengan toleransi deadband <span className="font-mono">±1.0°C</span>. Website ini berfungsi untuk memantau parameter dan mengirim pembaruan nilai setpoint.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <ConfirmSetpointModal
        isOpen={confirmOpen}
        currentSetpoint={activeSetpoint}
        pendingSetpoint={draftSetpoint}
        deadband={settings.deadband}
        mode={mode}
        isSending={isSending}
        onConfirm={handleConfirmApply}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
