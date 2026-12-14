import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Globe,
  RotateCcw,
  Save,
  Thermometer,
  Wifi,
  XCircle,
} from 'lucide-react';
import { testEsp32ConnectionAction } from '../services/settingsHelpers';
import {
  ApiProtocol,
  DEFAULT_SETTINGS,
  OperationMode,
  SystemSettings,
} from '../types/iot';

interface SettingsPageProps {
  settings: SystemSettings;
  onSaveSettings: (next: SystemSettings) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [form, setForm] = useState<SystemSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: 'idle' | 'testing' | 'ok' | 'error';
    message?: string;
  }>({ status: 'idle' });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized: SystemSettings = {
      ...form,
      defaultSetpoint: Math.max(0, Math.min(10, Number(form.defaultSetpoint) || 4)),
      minTempWarning: Number(form.minTempWarning),
      maxTempWarning: Number(form.maxTempWarning),
      maxCompressorTempWarning: Math.max(
        40,
        Math.min(100, Number(form.maxCompressorTempWarning) || 65)
      ),
      deadband: Math.max(0.2, Math.min(3, Number(form.deadband) || 1.0)),
      pollingIntervalSec: Math.max(1, Math.min(60, Number(form.pollingIntervalSec) || 2)),
    };
    onSaveSettings(sanitized);
    setForm(sanitized);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleResetDefaults = () => {
    setForm(DEFAULT_SETTINGS);
    onSaveSettings(DEFAULT_SETTINGS);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleTestEndpoint = async () => {
    setTestResult({ status: 'testing' });
    const res = await testEsp32ConnectionAction(form);
    if (res.ok) {
      setTestResult({
        status: 'ok',
        message: res.message,
      });
    } else {
      setTestResult({
        status: 'error',
        message: res.message,
      });
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-base font-semibold text-[#0A1E3D]">
            Pengaturan Sistem & Integrasi ESP32
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Konfigurasi batas suhu, interval polling, informasi perangkat, serta endpoint REST API / Firebase RTDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Default</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0A1E3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#112d57] whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Pengaturan sistem berhasil disimpan.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Pengaturan Setpoint & Batas Suhu */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Thermometer className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-[#0A1E3D]">
              Setpoint Default & Batas Peringatan Suhu
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="setting-default-setpoint"
                className="block text-xs font-medium text-slate-700"
              >
                Setpoint Default (0–10 °C)
              </label>
              <input
                id="setting-default-setpoint"
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={form.defaultSetpoint}
                onChange={(e) =>
                  setForm({ ...form, defaultSetpoint: parseFloat(e.target.value) || 0 })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="setting-deadband"
                className="block text-xs font-medium text-slate-700"
              >
                Deadband Toleransi (± °C)
              </label>
              <input
                id="setting-deadband"
                type="number"
                min={0.2}
                max={3.0}
                step={0.1}
                value={form.deadband}
                onChange={(e) =>
                  setForm({ ...form, deadband: parseFloat(e.target.value) || 1.0 })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="setting-min-warn"
                className="block text-xs font-medium text-slate-700"
              >
                Batas Bawah Warning (°C)
              </label>
              <input
                id="setting-min-warn"
                type="number"
                min={-5}
                max={8}
                step={0.5}
                value={form.minTempWarning}
                onChange={(e) =>
                  setForm({ ...form, minTempWarning: parseFloat(e.target.value) || 0 })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="setting-max-warn"
                className="block text-xs font-medium text-slate-700"
              >
                Batas Atas Warning (°C)
              </label>
              <input
                id="setting-max-warn"
                type="number"
                min={2}
                max={20}
                step={0.5}
                value={form.maxTempWarning}
                onChange={(e) =>
                  setForm({ ...form, maxTempWarning: parseFloat(e.target.value) || 8 })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-slate-100">
            <div>
              <label
                htmlFor="setting-comp-warn"
                className="block text-xs font-medium text-slate-700"
              >
                Batas Panas Kompresor (°C)
              </label>
              <input
                id="setting-comp-warn"
                type="number"
                min={40}
                max={100}
                step={1}
                value={form.maxCompressorTempWarning}
                onChange={(e) =>
                  setForm({
                    ...form,
                    maxCompressorTempWarning: parseFloat(e.target.value) || 65,
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="setting-polling"
                className="block text-xs font-medium text-slate-700"
              >
                Interval Pembaruan Data (Polling)
              </label>
              <select
                id="setting-polling"
                value={form.pollingIntervalSec}
                onChange={(e) =>
                  setForm({ ...form, pollingIntervalSec: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value={1}>Setiap 1 detik</option>
                <option value={2}>Setiap 2 detik (Direkomendasikan)</option>
                <option value={5}>Setiap 5 detik</option>
                <option value={10}>Setiap 10 detik</option>
                <option value={30}>Setiap 30 detik</option>
              </select>
            </div>
          </div>
        </section>

        {/* 2. Komunikasi ESP32 (Mode, REST API / Firebase RTDB) */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Globe className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-[#0A1E3D]">
              Konfigurasi Komunikasi ESP32
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Mode Operasi
              </label>
              <select
                value={form.mode}
                onChange={(e) =>
                  setForm({ ...form, mode: e.target.value as OperationMode })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="demo">Demo Mode (Simulasi Lokal)</option>
                <option value="live">Live Mode (Perangkat ESP32)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Protokol Integrasi
              </label>
              <select
                value={form.apiProtocol}
                onChange={(e) =>
                  setForm({ ...form, apiProtocol: e.target.value as ApiProtocol })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="rest">REST API (HTTP JSON)</option>
                <option value="firebase_rtdb">Firebase Realtime Database</option>
              </select>
            </div>
          </div>

          {form.apiProtocol === 'rest' ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="rest-telemetry-url"
                  className="block text-xs font-medium text-slate-700"
                >
                  Endpoint GET Telemetry ESP32
                </label>
                <input
                  id="rest-telemetry-url"
                  type="url"
                  value={form.restTelemetryUrl}
                  onChange={(e) =>
                    setForm({ ...form, restTelemetryUrl: e.target.value })
                  }
                  placeholder="http://192.168.1.100/api/telemetry"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="rest-setpoint-url"
                  className="block text-xs font-medium text-slate-700"
                >
                  Endpoint POST Setpoint ESP32
                </label>
                <input
                  id="rest-setpoint-url"
                  type="url"
                  value={form.restSetpointUrl}
                  onChange={(e) =>
                    setForm({ ...form, restSetpointUrl: e.target.value })
                  }
                  placeholder="http://192.168.1.100/api/setpoint"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="firebase-rtdb-url"
                className="block text-xs font-medium text-slate-700"
              >
                URL Node Firebase Realtime Database (.json)
              </label>
              <input
                id="firebase-rtdb-url"
                type="url"
                value={form.firebaseRtdbUrl}
                onChange={(e) =>
                  setForm({ ...form, firebaseRtdbUrl: e.target.value })
                }
                placeholder="https://project-id-default-rtdb.firebaseio.com/refrigerator.json"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-token"
              className="block text-xs font-medium text-slate-700"
            >
              Token Autentikasi (Opsional)
            </label>
            <input
              id="auth-token"
              type="password"
              value={form.authToken}
              onChange={(e) => setForm({ ...form, authToken: e.target.value })}
              placeholder="Bearer token atau Firebase DB secret (opsional)"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleTestEndpoint}
              disabled={testResult.status === 'testing'}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0A1E3D] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Wifi className="h-3.5 w-3.5 text-sky-600" />
              <span>
                {testResult.status === 'testing' ? 'Menguji Endpoint...' : 'Uji Koneksi Endpoint'}
              </span>
            </button>

            {testResult.status === 'ok' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{testResult.message}</span>
              </span>
            )}
            {testResult.status === 'error' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{testResult.message}</span>
              </span>
            )}
          </div>
        </section>

        {/* 3. Informasi Perangkat ESP32 */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Cpu className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-[#0A1E3D]">
              Informasi Perangkat ESP32
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Nama Unit Kulkas
              </label>
              <input
                type="text"
                value={form.deviceInfo.unitName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    deviceInfo: { ...form.deviceInfo, unitName: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                ID Perangkat
              </label>
              <input
                type="text"
                value={form.deviceInfo.deviceId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    deviceInfo: { ...form.deviceInfo, deviceId: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Model Board
              </label>
              <input
                type="text"
                value={form.deviceInfo.boardModel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    deviceInfo: { ...form.deviceInfo, boardModel: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Firmware Kontrol
              </label>
              <input
                type="text"
                value={form.deviceInfo.firmwareVersion}
                onChange={(e) =>
                  setForm({
                    ...form,
                    deviceInfo: { ...form.deviceInfo, firmwareVersion: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Lokasi Pemasangan
              </label>
              <input
                type="text"
                value={form.deviceInfo.location}
                onChange={(e) =>
                  setForm({
                    ...form,
                    deviceInfo: { ...form.deviceInfo, location: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 4. Informasi Sensor & Kontrak JSON */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Thermometer className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-[#0A1E3D]">
              Informasi Sensor DS18B20 & Format JSON
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tipe Sensor
              </label>
              <input
                type="text"
                value={form.sensorInfo.sensorModel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sensorInfo: { ...form.sensorInfo, sensorModel: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Antarmuka Sensor
              </label>
              <input
                type="text"
                value={form.sensorInfo.interfaceType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sensorInfo: { ...form.sensorInfo, interfaceType: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Pin GPIO ESP32
              </label>
              <input
                type="text"
                value={form.sensorInfo.gpioPin}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sensorInfo: { ...form.sensorInfo, gpioPin: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-700 mb-1.5">
              Struktur JSON Telemetri yang Diharapkan dari ESP32
            </div>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-700">
{`{
  "temperature": 4.5,
  "temp_cabinet_1": 4.2,
  "temp_cabinet_2": 4.8,
  "temp_compressor": 48.5,
  "setpoint": 4.0,
  "compressor": true,
  "power_source": "PLTS",
  "esp32_status": "online",
  "sensor_status": "connected",
  "timestamp": "2026-12-14T08:00:00"
}`}
            </pre>
          </div>
        </section>
      </div>
    </form>
  );
};
