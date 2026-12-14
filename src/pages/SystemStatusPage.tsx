import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Power,
  RefreshCw,
  Thermometer,
  Wifi,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ConnectionState,
  Esp32TelemetryPayload,
  OperationMode,
  SystemSettings,
  ThermalCondition,
} from '../types/iot';

interface SystemStatusPageProps {
  mode: OperationMode;
  connection: ConnectionState;
  telemetry: Esp32TelemetryPayload | null;
  condition: ThermalCondition;
  settings: SystemSettings;
  onRefreshNow: () => void;
}

type HealthTone = 'green' | 'amber' | 'red';

interface StatusItemCard {
  id: string;
  label: string;
  valueText: string;
  detail: string;
  tone: HealthTone;
  icon: React.ComponentType<{ className?: string }>;
  subReadings?: { name: string; value: string }[];
}

const TONE_STYLES: Record<
  HealthTone,
  {
    border: string;
    badgeBg: string;
    badgeText: string;
    badgeLabel: string;
    iconColor: string;
    StateIcon: React.ComponentType<{ className?: string }>;
  }
> = {
  green: {
    border: 'border-slate-200',
    badgeBg: 'bg-emerald-50 border-emerald-200',
    badgeText: 'text-emerald-700',
    badgeLabel: 'Normal',
    iconColor: 'text-emerald-600',
    StateIcon: CheckCircle2,
  },
  amber: {
    border: 'border-amber-200',
    badgeBg: 'bg-amber-50 border-amber-200',
    badgeText: 'text-amber-700',
    badgeLabel: 'Peringatan',
    iconColor: 'text-amber-600',
    StateIcon: AlertTriangle,
  },
  red: {
    border: 'border-rose-200',
    badgeBg: 'bg-rose-50 border-rose-200',
    badgeText: 'text-rose-700',
    badgeLabel: 'Gangguan',
    iconColor: 'text-rose-600',
    StateIcon: XCircle,
  },
};

export const SystemStatusPage: React.FC<SystemStatusPageProps> = ({
  mode,
  connection,
  telemetry,
  condition,
  settings,
  onRefreshNow,
}) => {
  const isOnline =
    connection.connected &&
    telemetry !== null &&
    telemetry.esp32_status === 'online';

  const sensorOk =
    isOnline && telemetry !== null && telemetry.sensor_status === 'connected';

  const wifiOk =
    isOnline && telemetry !== null && telemetry.wifi_status === 'connected';

  const formattedLastUpdate = connection.lastSuccessAt
    ? new Date(connection.lastSuccessAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Belum pernah terhubung';

  const cab1Text =
    sensorOk && telemetry
      ? `${(telemetry.temp_cabinet_1 ?? telemetry.temperature).toFixed(1)} °C`
      : '—';
  const cab2Text =
    sensorOk && telemetry && telemetry.temp_cabinet_2 != null
      ? `${telemetry.temp_cabinet_2.toFixed(1)} °C`
      : '—';
  const compTempText =
    sensorOk && telemetry && telemetry.temp_compressor != null
      ? `${telemetry.temp_compressor.toFixed(1)} °C`
      : '—';

  const items: StatusItemCard[] = [
    {
      id: 'esp32',
      label: 'Mikrokontroler ESP32',
      valueText: isOnline ? 'Online' : 'Offline',
      detail: isOnline
        ? `${settings.deviceInfo.boardModel} · ${settings.deviceInfo.deviceId}`
        : connection.lastError || 'Perangkat tidak merespons permintaan telemetri.',
      tone: isOnline ? 'green' : 'red',
      icon: Cpu,
    },
    {
      id: 'ds18b20',
      label: 'Sensor Suhu DS18B20 (3 Titik)',
      valueText: !isOnline
        ? 'Tidak Diketahui (ESP32 Offline)'
        : sensorOk
          ? '3 Sensor Connected'
          : 'Disconnected',
      detail: !isOnline
        ? 'Status ke-3 sensor tidak dapat dibaca tanpa koneksi ESP32.'
        : sensorOk
          ? `${settings.sensorInfo.interfaceType} pada ${settings.sensorInfo.gpioPin}`
          : 'Sensor gagal merespons jalur 1-Wire. Periksa kabel data & pull-up.',
      tone: !isOnline ? 'amber' : sensorOk ? 'green' : 'red',
      icon: Thermometer,
      subReadings: [
        { name: 'Dalam Kulkas 1', value: cab1Text },
        { name: 'Dalam Kulkas 2', value: cab2Text },
        { name: 'Pada Kompresor', value: compTempText },
      ],
    },
    {
      id: 'compressor',
      label: 'Kompresor Pendingin',
      valueText:
        !isOnline || telemetry === null
          ? 'Tidak Diketahui'
          : telemetry.compressor
            ? 'ON'
            : 'OFF',
      detail:
        !isOnline || telemetry === null
          ? 'Status aktuator menunggu pembacaan valid dari ESP32.'
          : telemetry.compressor
            ? `Pendinginan aktif · Suhu kompresor ${compTempText} · ${condition}`
            : `Kompresor standby · Suhu kompresor ${compTempText} · ${condition}`,
      tone: !isOnline
        ? 'amber'
        : condition === 'Warning'
          ? 'amber'
          : 'green',
      icon: Power,
    },
    {
      id: 'power',
      label: 'Sumber Listrik',
      valueText:
        !isOnline || telemetry === null
          ? 'Tidak Diketahui'
          : telemetry.power_source,
      detail:
        !isOnline || telemetry === null
          ? 'Informasi sumber energi (PLTS/PLN) belum tersedia.'
          : telemetry.power_source === 'PLTS'
            ? 'Beroperasi menggunakan Pembangkit Listrik Tenaga Surya'
            : 'Beroperasi menggunakan jaringan cadangan PLN',
      tone: !isOnline
        ? 'amber'
        : telemetry?.power_source === 'PLN'
          ? 'amber'
          : 'green',
      icon: Zap,
    },
    {
      id: 'wifi',
      label: 'Koneksi Wi-Fi',
      valueText: wifiOk ? 'Connected' : 'Disconnected',
      detail: wifiOk
        ? mode === 'demo'
          ? 'Simulasi tautan Wi-Fi aktif (Demo Mode)'
          : `Terhubung via ${settings.apiProtocol === 'rest' ? 'REST API' : 'Firebase RTDB'}`
        : 'Koneksi Wi-Fi terputus atau endpoint tidak dapat dijangkau.',
      tone: wifiOk ? 'green' : 'red',
      icon: Wifi,
    },
    {
      id: 'last_update',
      label: 'Last Update Time',
      valueText: formattedLastUpdate,
      detail: `Interval pembaruan: setiap ${settings.pollingIntervalSec} detik`,
      tone: connection.lastSuccessAt
        ? isOnline
          ? 'green'
          : 'amber'
        : 'red',
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-base font-semibold text-[#0A1E3D]">
            Diagnostik Kondisi Perangkat & Jaringan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Indikator status: Hijau (Normal), Kuning (Peringatan), Merah (Gangguan).
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshNow}
          disabled={connection.isFetching}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0A1E3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#112d57] disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${connection.isFetching ? 'animate-spin' : ''}`}
          />
          <span>{connection.isFetching ? 'Memeriksa...' : 'Periksa Koneksi'}</span>
        </button>
      </section>

      {/* 6 Status Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const toneStyle = TONE_STYLES[item.tone];
          const ItemIcon = item.icon;
          const StateIcon = toneStyle.StateIcon;

          return (
            <article
              key={item.id}
              className={`rounded-xl border bg-white p-5 ${toneStyle.border}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 text-slate-600">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0A1E3D]">
                    <ItemIcon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-semibold text-[#0A1E3D]">
                    {item.label}
                  </span>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold shrink-0 ${toneStyle.badgeBg} ${toneStyle.badgeText}`}
                >
                  <StateIcon className={`h-3.5 w-3.5 ${toneStyle.iconColor}`} />
                  <span>{toneStyle.badgeLabel}</span>
                </div>
              </div>

              <div className="mt-4 font-mono text-lg font-semibold text-slate-900 break-words">
                {item.valueText}
              </div>

              {item.subReadings && (
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs">
                  {item.subReadings.map((sr) => (
                    <div
                      key={sr.name}
                      className="flex items-center justify-between text-slate-600"
                    >
                      <span>{sr.name}</span>
                      <span className="font-mono font-semibold tabular-nums text-[#0A1E3D]">
                        {sr.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                {item.detail}
              </p>
            </article>
          );
        })}
      </div>

      {/* Diagnostic Payload Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-[#0A1E3D]">
            Paket Telemetri Terakhir dari ESP32
          </h3>
          <span className="text-xs font-mono text-slate-500">
            {mode === 'demo' ? 'Sumber: Simulator Demo' : `Sumber: ${settings.apiProtocol.toUpperCase()}`}
          </span>
        </div>

        {telemetry && isOnline ? (
          <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
            {JSON.stringify(telemetry, null, 2)}
          </pre>
        ) : (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            Tidak ada paket telemetri aktif saat ini. Status perangkat tidak dikarang ketika koneksi terputus.
          </div>
        )}
      </section>
    </div>
  );
};
