import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  Power,
  RefreshCw,
  Snowflake,
  Sun,
  Thermometer,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { TemperatureChart } from '../components/TemperatureChart';
import {
  CompressorMetrics,
  Esp32TelemetryPayload,
  OperationMode,
  PowerSource,
  SystemSettings,
  TelemetryDataPoint,
  ThermalCondition,
} from '../types/iot';

interface DashboardPageProps {
  mode: OperationMode;
  isConnected: boolean;
  telemetry: Esp32TelemetryPayload | null;
  condition: ThermalCondition;
  realtimeSeries: TelemetryDataPoint[];
  compressorMetrics: CompressorMetrics;
  settings: SystemSettings;
  onNavigateControl: () => void;
  onDemoTogglePower?: () => void;
  onDemoDoorOpen?: () => void;
  onDemoToggleEsp32?: () => void;
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  mode,
  isConnected,
  telemetry,
  condition,
  realtimeSeries,
  compressorMetrics,
  settings,
  onNavigateControl,
  onDemoTogglePower,
  onDemoDoorOpen,
  onDemoToggleEsp32,
}) => {
  const [chartView, setChartView] = useState<'cabinet' | 'compressor'>('cabinet');

  const hasLiveReading =
    isConnected &&
    telemetry !== null &&
    telemetry.esp32_status === 'online' &&
    telemetry.sensor_status === 'connected';

  const actualTemp = hasLiveReading && telemetry ? telemetry.temperature : null;
  const tempCab1 =
    hasLiveReading && telemetry
      ? (telemetry.temp_cabinet_1 ?? telemetry.temperature)
      : null;
  const tempCab2 =
    hasLiveReading && telemetry ? (telemetry.temp_cabinet_2 ?? null) : null;
  const tempCompressor =
    hasLiveReading && telemetry ? (telemetry.temp_compressor ?? null) : null;

  const setpoint =
    isConnected && telemetry
      ? telemetry.setpoint
      : mode === 'demo'
        ? settings.defaultSetpoint
        : null;
  const delta =
    actualTemp !== null && setpoint !== null ? actualTemp - setpoint : null;

  const conditionBadge = (() => {
    switch (condition) {
      case 'Cooling':
        return {
          label: 'Cooling',
          textClass: 'text-sky-700',
          bgClass: 'bg-sky-50 border-sky-200',
          icon: Snowflake,
        };
      case 'Normal':
        return {
          label: 'Normal',
          textClass: 'text-emerald-700',
          bgClass: 'bg-emerald-50 border-emerald-200',
          icon: CheckCircle2,
        };
      case 'Warning':
        return {
          label: 'Warning',
          textClass: 'text-amber-700',
          bgClass: 'bg-amber-50 border-amber-200',
          icon: AlertTriangle,
        };
      default:
        return {
          label: 'Offline',
          textClass: 'text-rose-700',
          bgClass: 'bg-rose-50 border-rose-200',
          icon: WifiOff,
        };
    }
  })();

  const ConditionIcon = conditionBadge.icon;

  const powerSource: PowerSource | null =
    isConnected && telemetry ? telemetry.power_source : null;
  const wifiConnected =
    isConnected && telemetry ? telemetry.wifi_status === 'connected' : false;
  const esp32Online =
    isConnected && telemetry ? telemetry.esp32_status === 'online' : false;
  const sensorConnected =
    isConnected && telemetry ? telemetry.sensor_status === 'connected' : false;

  const sensor1Status =
    isConnected && telemetry
      ? (telemetry.sensor_1_status ?? telemetry.sensor_status)
      : 'disconnected';
  const sensor2Status =
    isConnected && telemetry
      ? (telemetry.sensor_2_status ?? telemetry.sensor_status)
      : 'disconnected';
  const sensor3Status =
    isConnected && telemetry
      ? (telemetry.sensor_3_status ?? telemetry.sensor_status)
      : 'disconnected';

  const maxCompWarn = settings.maxCompressorTempWarning ?? 65;
  const compressorThermalLabel =
    tempCompressor === null
      ? 'Menunggu data sensor'
      : tempCompressor >= maxCompWarn
        ? 'Overheat (Panas Berlebih)'
        : tempCompressor >= 52
          ? 'Panas Tinggi (Kerja Keras)'
          : 'Suhu Kerja Normal';

  const compressorThermalTone =
    tempCompressor === null
      ? 'text-slate-500'
      : tempCompressor >= maxCompWarn
        ? 'text-rose-700'
        : tempCompressor >= 52
          ? 'text-amber-700'
          : 'text-emerald-700';

  return (
    <div className="space-y-6">
      {/* Demo Simulation Quick Toolbar (only visible in Demo Mode) */}
      {mode === 'demo' && (
        <section
          aria-label="Kontrol simulasi demo"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-3.5"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-amber-900">
              Mode Simulasi Aktif (DEMO)
            </div>
            <p className="text-xs text-amber-800/90 mt-0.5">
              Data 3 sensor suhu dan siklus kompresor disimulasikan secara berkala. Gunakan tombol di kanan untuk menguji respons dashboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDemoDoorOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100/60 whitespace-nowrap"
            >
              <Flame className="h-3.5 w-3.5 text-amber-600" />
              <span>Simulasi Pintu Dibuka (+2.5°C)</span>
            </button>
            <button
              type="button"
              onClick={onDemoTogglePower}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100/60 whitespace-nowrap"
            >
              <Zap className="h-3.5 w-3.5 text-sky-600" />
              <span>Ganti Sumber PLTS / PLN</span>
            </button>
            <button
              type="button"
              onClick={onDemoToggleEsp32}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100/60 whitespace-nowrap"
            >
              <WifiOff className="h-3.5 w-3.5 text-rose-600" />
              <span>
                {esp32Online ? 'Simulasi Putus Koneksi' : 'Pulihkan Koneksi Demo'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* A. TEMPERATURE MONITORING */}
      <section aria-labelledby="section-temp-monitoring" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="section-temp-monitoring"
              className="text-base font-semibold text-[#0A1E3D]"
            >
              Temperature Monitoring
            </h2>
            <p className="text-xs text-slate-500">
              Pemantauan suhu aktual kabin kulkas (2 sensor internal) dan suhu kompresor terhadap target setpoint ESP32
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateControl}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0A1E3D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#112d57] transition-colors whitespace-nowrap shrink-0"
          >
            <Thermometer className="h-3.5 w-3.5" />
            <span>Atur Setpoint</span>
          </button>
        </div>

        {/* 4 Primary Temperature Summary KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Suhu Aktual Rata-rata Kulkas */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">
              Suhu Aktual Kulkas (Rata-rata)
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#0A1E3D]">
                {actualTemp !== null ? actualTemp.toFixed(1) : '—'}
              </span>
              <span className="font-mono text-sm text-slate-400">°C</span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {sensorConnected
                ? 'Gabungan Sensor Kulkas 1 & 2'
                : 'Sensor DS18B20 tidak terbaca'}
            </div>
          </div>

          {/* Setpoint Suhu */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Setpoint Suhu</div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-sky-700">
                {setpoint !== null ? setpoint.toFixed(1) : '—'}
              </span>
              <span className="font-mono text-sm text-slate-400">°C</span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Deadband kontrol ±{settings.deadband.toFixed(1)} °C
            </div>
          </div>

          {/* Selisih (Error) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">
              Selisih (Aktual − Setpoint)
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span
                className={`font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                  delta === null
                    ? 'text-slate-400'
                    : Math.abs(delta) <= settings.deadband
                      ? 'text-emerald-700'
                      : delta > settings.deadband
                        ? 'text-amber-700'
                        : 'text-sky-700'
                }`}
              >
                {delta !== null
                  ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}`
                  : '—'}
              </span>
              <span className="font-mono text-sm text-slate-400">°C</span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Input error logika fuzzy ESP32
            </div>
          </div>

          {/* Indikator Kondisi Suhu */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Kondisi Suhu</div>
            <div className="mt-2.5 flex items-center gap-2.5">
              <div
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold ${conditionBadge.bgClass} ${conditionBadge.textClass}`}
              >
                <ConditionIcon className="h-4 w-4 shrink-0" />
                <span>{conditionBadge.label}</span>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-500">
              Batas aman kabin {settings.minTempWarning.toFixed(1)}–
              {settings.maxTempWarning.toFixed(1)} °C
            </div>
          </div>
        </div>

        {/* 3 Kotak Sensor Suhu (2 Dalam Kulkas + 1 Kompresor) */}
        <div
          aria-label="Pembacaan tiga titik sensor suhu DS18B20"
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          {/* Kotak 1: Sensor Suhu Dalam Kulkas 1 */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700">
                  <Snowflake className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#0A1E3D]">
                    Sensor Suhu Dalam Kulkas 1
                  </div>
                  <div className="text-xs text-slate-500">
                    Sensor 1 · Area Kabin Atas / Evaporator
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-semibold shrink-0 ${
                  isConnected && sensor1Status === 'connected'
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {isConnected && sensor1Status === 'connected' ? 'Connected' : 'Offline'}
              </span>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold tabular-nums text-[#0A1E3D]">
                  {tempCab1 !== null ? tempCab1.toFixed(1) : '—'}
                </span>
                <span className="font-mono text-xs text-slate-400">°C</span>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {tempCab1 !== null && setpoint !== null
                  ? `Δ ${(tempCab1 - setpoint >= 0 ? '+' : '')}${(tempCab1 - setpoint).toFixed(1)}°C`
                  : 'Menunggu pembacaan'}
              </span>
            </div>
          </div>

          {/* Kotak 2: Sensor Suhu Dalam Kulkas 2 */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700">
                  <Thermometer className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#0A1E3D]">
                    Sensor Suhu Dalam Kulkas 2
                  </div>
                  <div className="text-xs text-slate-500">
                    Sensor 2 · Area Kabin Bawah / Rak Utama
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-semibold shrink-0 ${
                  isConnected && sensor2Status === 'connected'
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {isConnected && sensor2Status === 'connected' ? 'Connected' : 'Offline'}
              </span>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold tabular-nums text-[#0A1E3D]">
                  {tempCab2 !== null ? tempCab2.toFixed(1) : '—'}
                </span>
                <span className="font-mono text-xs text-slate-400">°C</span>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {tempCab2 !== null && setpoint !== null
                  ? `Δ ${(tempCab2 - setpoint >= 0 ? '+' : '')}${(tempCab2 - setpoint).toFixed(1)}°C`
                  : 'Menunggu pembacaan'}
              </span>
            </div>
          </div>

          {/* Kotak 3: Sensor Suhu Pada Kompresor */}
          <div
            className={`rounded-xl border bg-white p-5 ${
              tempCompressor !== null && tempCompressor >= maxCompWarn
                ? 'border-rose-300'
                : tempCompressor !== null && tempCompressor >= 52
                  ? 'border-amber-200'
                  : 'border-slate-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                  <Gauge className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#0A1E3D]">
                    Sensor Suhu Pada Kompresor
                  </div>
                  <div className="text-xs text-slate-500">
                    Sensor 3 · Monitoring Panas Kerja Kompresor
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-semibold shrink-0 ${
                  isConnected && sensor3Status === 'connected'
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {isConnected && sensor3Status === 'connected' ? 'Connected' : 'Offline'}
              </span>
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold tabular-nums text-[#0A1E3D]">
                  {tempCompressor !== null ? tempCompressor.toFixed(1) : '—'}
                </span>
                <span className="font-mono text-xs text-slate-400">°C</span>
              </div>
              <span className={`text-xs font-semibold ${compressorThermalTone}`}>
                {compressorThermalLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Real-time Temperature Graph */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#0A1E3D]">
                Grafik Suhu Real-Time
              </h3>
              <p className="text-xs text-slate-500">
                {chartView === 'cabinet'
                  ? 'Perbandingan suhu Sensor Kulkas 1, Sensor Kulkas 2, dan rata-rata terhadap setpoint'
                  : 'Pemantauan kenaikan suhu body kompresor saat bekerja mengejar target setpoint'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Pilih grafik sensor"
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  onClick={() => setChartView('cabinet')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    chartView === 'cabinet'
                      ? 'bg-white text-[#0A1E3D] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Dalam Kulkas (1 & 2)
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('compressor')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    chartView === 'compressor'
                      ? 'bg-white text-[#0A1E3D] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Suhu Kompresor
                </button>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500">
                {realtimeSeries.length} titik · {settings.pollingIntervalSec} dtk
              </div>
            </div>
          </div>

          <TemperatureChart
            data={realtimeSeries}
            deadband={settings.deadband}
            maxCompressorWarning={maxCompWarn}
            chartMode={chartView}
            height={300}
            emptyMessage={
              mode === 'live' && !isConnected
                ? 'ESP32 tidak terhubung. Periksa koneksi atau konfigurasi endpoint di menu Settings.'
                : 'Menunggu sampel suhu pertama...'
            }
          />
        </div>
      </section>

      {/* B & C: COMPRESSOR & ELECTRICAL MONITORING */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* B. Compressor Monitoring */}
        <section
          aria-labelledby="section-compressor-monitoring"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="section-compressor-monitoring"
                className="text-base font-semibold text-[#0A1E3D]"
              >
                Compressor Monitoring
              </h2>
              <p className="text-xs text-slate-500">
                Status aktuator pendingin, suhu kompresor, dan statistik siklus operasi
              </p>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold ${
                !isConnected || telemetry === null
                  ? 'border-slate-200 bg-slate-50 text-slate-500'
                  : compressorMetrics.isOn
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>
                {!isConnected || telemetry === null
                  ? 'TIDAK DIKETAHUI'
                  : compressorMetrics.isOn
                    ? 'ON'
                    : 'OFF'}
              </span>
            </div>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600">Status Kompresor</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#0A1E3D]">
                {!isConnected || telemetry === null
                  ? '—'
                  : compressorMetrics.isOn
                    ? 'ON (Pendinginan Aktif)'
                    : 'OFF (Standby)'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600">Suhu Body Kompresor</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900">
                {tempCompressor !== null ? `${tempCompressor.toFixed(1)} °C` : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600">Durasi Kompresor Menyala (Sesi Ini)</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900">
                {!isConnected || telemetry === null
                  ? '—'
                  : compressorMetrics.isOn
                    ? formatDuration(compressorMetrics.currentOnDurationSec)
                    : '00:00:00 (Standby)'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600">Total Waktu Operasi Kompresor</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900">
                {formatDuration(compressorMetrics.totalRuntimeSec)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600">Jumlah Siklus ON/OFF</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900">
                {compressorMetrics.cycleCount} siklus
              </dd>
            </div>
          </dl>
        </section>

        {/* C. Electrical & System Monitoring */}
        <section
          aria-labelledby="section-electrical-monitoring"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="section-electrical-monitoring"
                className="text-base font-semibold text-[#0A1E3D]"
              >
                Electrical & Control Monitoring
              </h2>
              <p className="text-xs text-slate-500">
                Sumber energi PLTS/PLN dan kesiapan perangkat keras ESP32
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              {powerSource === 'PLTS' ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : (
                <Zap className="h-4 w-4 text-sky-600" />
              )}
              <span>{powerSource ?? 'Tidak Diketahui'}</span>
            </div>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2 text-slate-600">
                <Sun className="h-4 w-4 text-slate-400" />
                <span>Sumber Energi</span>
              </dt>
              <dd className="font-mono font-semibold text-[#0A1E3D]">
                {powerSource === null
                  ? '—'
                  : powerSource === 'PLTS'
                    ? 'PLTS (Tenaga Surya)'
                    : 'PLN (Jaringan Listrik)'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2 text-slate-600">
                <Cpu className="h-4 w-4 text-slate-400" />
                <span>Status ESP32</span>
              </dt>
              <dd
                className={`font-semibold ${
                  !isConnected || telemetry === null
                    ? 'text-rose-700'
                    : esp32Online
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                }`}
              >
                {!isConnected || telemetry === null
                  ? 'Offline / Terputus'
                  : esp32Online
                    ? 'Online'
                    : 'Offline'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2 text-slate-600">
                <Thermometer className="h-4 w-4 text-slate-400" />
                <span>Status Sensor DS18B20 (3 Titik)</span>
              </dt>
              <dd
                className={`font-semibold ${
                  !isConnected || telemetry === null
                    ? 'text-slate-500'
                    : sensorConnected
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                }`}
              >
                {!isConnected || telemetry === null
                  ? 'Tidak Diketahui'
                  : sensorConnected
                    ? '3/3 Connected'
                    : 'Disconnected'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2 text-slate-600">
                <Wifi className="h-4 w-4 text-slate-400" />
                <span>Status Koneksi Wi-Fi</span>
              </dt>
              <dd
                className={`font-semibold ${
                  !isConnected || telemetry === null
                    ? 'text-rose-700'
                    : wifiConnected
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                }`}
              >
                {!isConnected || telemetry === null
                  ? 'Disconnected'
                  : wifiConnected
                    ? 'Connected'
                    : 'Disconnected'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2 text-slate-600">
                <Activity className="h-4 w-4 text-slate-400" />
                <span>Status Sistem Kontrol</span>
              </dt>
              <dd className="font-medium text-slate-900 flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 text-sky-600" />
                <span>
                  {!isConnected || !esp32Online
                    ? 'Terputus (Menunggu ESP32)'
                    : !sensorConnected
                      ? 'Terhenti (Gangguan Sensor)'
                      : 'Logika Fuzzy Aktif (ESP32)'}
                </span>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
};
