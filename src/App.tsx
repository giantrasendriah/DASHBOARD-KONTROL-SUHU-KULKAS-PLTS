import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, FlaskConical, RefreshCw } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { SystemStatusPage } from './pages/SystemStatusPage';
import { TemperatureControlPage } from './pages/TemperatureControlPage';
import {
  DemoSimulationState,
  createInitialDemoState,
  generateInitialDemoHistory,
  stepDemoSimulation,
} from './services/demoSimulator';
import { fetchEsp32Telemetry, sendEsp32Setpoint } from './services/esp32Client';
import {
  CompressorMetrics,
  ConnectionState,
  DEFAULT_SETTINGS,
  Esp32TelemetryPayload,
  NavPage,
  OperationMode,
  SystemSettings,
  TelemetryDataPoint,
  evaluateThermalCondition,
} from './types/iot';

const SETTINGS_STORAGE_KEY = 'coolsense_esp32_settings_v1';
const LIVE_HISTORY_STORAGE_KEY = 'coolsense_esp32_live_history_v1';
const MAX_REALTIME_POINTS = 36;
const MAX_HISTORY_RECORDS = 500;

function loadStoredSettings(): SystemSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SystemSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      deviceInfo: {
        ...DEFAULT_SETTINGS.deviceInfo,
        ...(parsed.deviceInfo ?? {}),
      },
      sensorInfo: {
        ...DEFAULT_SETTINGS.sensorInfo,
        ...(parsed.sensorInfo ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadStoredLiveHistory(): TelemetryDataPoint[] {
  try {
    const raw = localStorage.getItem(LIVE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [settings, setSettings] = useState<SystemSettings>(loadStoredSettings);
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Demo Simulator State
  const demoStateRef = useRef<DemoSimulationState>(
    createInitialDemoState(settings.defaultSetpoint)
  );
  const demoBoostRef = useRef<number>(0);

  // Telemetry & History Buffers (separated cleanly between Demo and Live)
  const [demoTelemetry, setDemoTelemetry] = useState<Esp32TelemetryPayload | null>(null);
  const [demoRealtimeSeries, setDemoRealtimeSeries] = useState<TelemetryDataPoint[]>([]);
  const [demoHistory, setDemoHistory] = useState<TelemetryDataPoint[]>(() =>
    generateInitialDemoHistory(loadStoredSettings(), 42)
  );

  const [liveTelemetry, setLiveTelemetry] = useState<Esp32TelemetryPayload | null>(null);
  const [liveRealtimeSeries, setLiveRealtimeSeries] = useState<TelemetryDataPoint[]>([]);
  const [liveHistory, setLiveHistory] = useState<TelemetryDataPoint[]>(loadStoredLiveHistory);

  // Connection State
  const [demoConnection, setDemoConnection] = useState<ConnectionState>({
    connected: true,
    lastSuccessAt: new Date().toISOString(),
    lastError: null,
    isFetching: false,
  });

  const [liveConnection, setLiveConnection] = useState<ConnectionState>({
    connected: false,
    lastSuccessAt: null,
    lastError: 'Belum terhubung ke perangkat ESP32.',
    isFetching: false,
  });

  // Compressor Operational Metrics per Mode
  const [demoCompressor, setDemoCompressor] = useState<CompressorMetrics>({
    isOn: true,
    currentOnDurationSec: 184,
    totalRuntimeSec: 15420,
    cycleCount: 14,
  });

  const [liveCompressor, setLiveCompressor] = useState<CompressorMetrics>({
    isOn: false,
    currentOnDurationSec: 0,
    totalRuntimeSec: 0,
    cycleCount: 0,
  });

  const mode = settings.mode;
  const activeTelemetry = mode === 'demo' ? demoTelemetry : liveTelemetry;
  const activeConnection = mode === 'demo' ? demoConnection : liveConnection;
  const activeRealtimeSeries = mode === 'demo' ? demoRealtimeSeries : liveRealtimeSeries;
  const activeHistory = mode === 'demo' ? demoHistory : liveHistory;
  const activeCompressor = mode === 'demo' ? demoCompressor : liveCompressor;

  const updateCompressorStats = useCallback(
    (
      setFn: React.Dispatch<React.SetStateAction<CompressorMetrics>>,
      nextIsOn: boolean,
      elapsedSec: number
    ) => {
      setFn((prev) => {
        const transitionedToOn = !prev.isOn && nextIsOn;
        return {
          isOn: nextIsOn,
          currentOnDurationSec: nextIsOn
            ? (prev.isOn ? prev.currentOnDurationSec : 0) + elapsedSec
            : 0,
          totalRuntimeSec: prev.totalRuntimeSec + (nextIsOn ? elapsedSec : 0),
          cycleCount: prev.cycleCount + (transitionedToOn ? 1 : 0),
        };
      });
    },
    []
  );

  // Step Demo Mode Simulation
  const runDemoTick = useCallback(() => {
    const boost = demoBoostRef.current;
    demoBoostRef.current = 0;

    const { nextState, payload } = stepDemoSimulation(demoStateRef.current, boost);
    demoStateRef.current = nextState;

    const isEspOnline = payload.esp32_status === 'online';
    const isSensorOk = payload.sensor_status === 'connected';

    setDemoTelemetry(payload);
    setDemoConnection({
      connected: isEspOnline,
      lastSuccessAt: isEspOnline ? payload.timestamp : demoConnection.lastSuccessAt,
      lastError: isEspOnline
        ? null
        : 'Simulasi: Koneksi ESP32 terputus (Demo Disconnect).',
      isFetching: false,
    });

    if (isEspOnline && isSensorOk) {
      const cond = evaluateThermalCondition(
        payload.temperature,
        payload.setpoint,
        payload.compressor,
        payload.esp32_status,
        payload.sensor_status,
        settings,
        payload.temp_compressor
      );

      const pt: TelemetryDataPoint = {
        id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: payload.timestamp,
        temperature: payload.temperature,
        temp_cabinet_1: payload.temp_cabinet_1 ?? payload.temperature,
        temp_cabinet_2: payload.temp_cabinet_2 ?? null,
        temp_compressor: payload.temp_compressor ?? null,
        setpoint: payload.setpoint,
        compressor: payload.compressor,
        power_source: payload.power_source,
        esp32_status: payload.esp32_status,
        sensor_status: payload.sensor_status,
        condition: cond,
      };

      setDemoRealtimeSeries((prev) => [...prev.slice(-(MAX_REALTIME_POINTS - 1)), pt]);
      setDemoHistory((prev) => [...prev.slice(-(MAX_HISTORY_RECORDS - 1)), pt]);
    }

    updateCompressorStats(
      setDemoCompressor,
      isEspOnline ? payload.compressor : false,
      settings.pollingIntervalSec
    );
  }, [settings, updateCompressorStats, demoConnection.lastSuccessAt]);

  // Poll Live ESP32 Endpoint
  const runLivePoll = useCallback(async () => {
    setLiveConnection((prev) => ({ ...prev, isFetching: true }));
    const res = await fetchEsp32Telemetry(settings, 4500);

    if (res.ok && res.data) {
      const payload = res.data;
      const isEspOnline = payload.esp32_status === 'online';
      const isSensorOk = payload.sensor_status === 'connected';

      setLiveTelemetry(payload);
      setLiveConnection({
        connected: isEspOnline,
        lastSuccessAt: isEspOnline ? new Date().toISOString() : liveConnection.lastSuccessAt,
        lastError: isEspOnline
          ? isSensorOk
            ? null
            : 'Sensor DS18B20 pada ESP32 terputus (disconnected).'
          : 'ESP32 melaporkan status offline.',
        isFetching: false,
      });

      if (isEspOnline && isSensorOk) {
        const cond = evaluateThermalCondition(
          payload.temperature,
          payload.setpoint,
          payload.compressor,
          payload.esp32_status,
          payload.sensor_status,
          settings,
          payload.temp_compressor
        );

        const pt: TelemetryDataPoint = {
          id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: payload.timestamp,
          temperature: payload.temperature,
          temp_cabinet_1: payload.temp_cabinet_1 ?? payload.temperature,
          temp_cabinet_2: payload.temp_cabinet_2 ?? null,
          temp_compressor: payload.temp_compressor ?? null,
          setpoint: payload.setpoint,
          compressor: payload.compressor,
          power_source: payload.power_source,
          esp32_status: payload.esp32_status,
          sensor_status: payload.sensor_status,
          condition: cond,
        };

        setLiveRealtimeSeries((prev) => [...prev.slice(-(MAX_REALTIME_POINTS - 1)), pt]);
        setLiveHistory((prev) => {
          const next = [...prev.slice(-(MAX_HISTORY_RECORDS - 1)), pt];
          try {
            localStorage.setItem(LIVE_HISTORY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage quota errors
          }
          return next;
        });
      }

      updateCompressorStats(
        setLiveCompressor,
        isEspOnline ? payload.compressor : false,
        settings.pollingIntervalSec
      );
    } else {
      setLiveTelemetry(null);
      setLiveConnection((prev) => ({
        connected: false,
        lastSuccessAt: prev.lastSuccessAt,
        lastError: res.error || 'Koneksi ke ESP32 terputus.',
        isFetching: false,
      }));
    }
  }, [settings, updateCompressorStats, liveConnection.lastSuccessAt]);

  // Seed initial demo series on mount
  useEffect(() => {
    if (demoRealtimeSeries.length === 0) {
      const recentDemo = demoHistory.slice(-16);
      setDemoRealtimeSeries(recentDemo);
      const last = recentDemo[recentDemo.length - 1];
      if (last) {
        demoStateRef.current = {
          ...demoStateRef.current,
          tempCabinet1: last.temp_cabinet_1 ?? last.temperature,
          tempCabinet2: last.temp_cabinet_2 ?? last.temperature,
          tempCompressor: last.temp_compressor ?? 42.0,
          setpoint: last.setpoint,
          compressor: last.compressor,
          powerSource: last.power_source,
        };
        setDemoTelemetry({
          temperature: last.temperature,
          temp_cabinet_1: last.temp_cabinet_1 ?? last.temperature,
          temp_cabinet_2: last.temp_cabinet_2 ?? last.temperature,
          temp_compressor: last.temp_compressor ?? 42.0,
          setpoint: last.setpoint,
          compressor: last.compressor,
          power_source: last.power_source,
          esp32_status: 'online',
          sensor_status: 'connected',
          sensor_1_status: 'connected',
          sensor_2_status: 'connected',
          sensor_3_status: 'connected',
          wifi_status: 'connected',
          timestamp: last.timestamp,
        });
      }
    }
  }, []);

  // Main Polling Interval Effect
  useEffect(() => {
    const intervalMs = Math.max(1, settings.pollingIntervalSec) * 1000;

    if (mode === 'live') {
      void runLivePoll();
    }

    const id = setInterval(() => {
      if (mode === 'demo') {
        runDemoTick();
      } else {
        void runLivePoll();
      }
    }, intervalMs);

    return () => clearInterval(id);
  }, [mode, settings.pollingIntervalSec, runDemoTick, runLivePoll]);

  const handleSaveSettings = (nextSettings: SystemSettings) => {
    setSettings(nextSettings);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleMode = (nextMode: OperationMode) => {
    handleSaveSettings({ ...settings, mode: nextMode });
  };

  const handleApplySetpoint = async (
    newSetpoint: number
  ): Promise<{ ok: boolean; error?: string }> => {
    if (mode === 'demo') {
      demoStateRef.current = {
        ...demoStateRef.current,
        setpoint: newSetpoint,
      };
      setDemoTelemetry((prev) =>
        prev
          ? { ...prev, setpoint: newSetpoint, timestamp: new Date().toISOString() }
          : prev
      );
      return { ok: true };
    }

    const res = await sendEsp32Setpoint(newSetpoint, settings);
    if (res.ok) {
      setLiveTelemetry((prev) =>
        prev ? { ...prev, setpoint: newSetpoint } : prev
      );
    }
    return res;
  };

  const activeCondition = evaluateThermalCondition(
    activeTelemetry?.temperature ?? null,
    activeTelemetry?.setpoint ?? null,
    activeTelemetry?.compressor ?? null,
    activeTelemetry?.esp32_status ?? null,
    activeTelemetry?.sensor_status ?? null,
    settings,
    activeTelemetry?.temp_compressor
  );

  // Demo Interactive Actions
  const handleDemoTogglePower = () => {
    const nextPower =
      demoStateRef.current.powerSource === 'PLTS' ? 'PLN' : 'PLTS';
    demoStateRef.current = { ...demoStateRef.current, powerSource: nextPower };
    runDemoTick();
  };

  const handleDemoDoorOpen = () => {
    demoBoostRef.current += 2.5;
    runDemoTick();
  };

  const handleDemoToggleEsp32 = () => {
    demoStateRef.current = {
      ...demoStateRef.current,
      esp32Online: !demoStateRef.current.esp32Online,
    };
    runDemoTick();
  };

  const handleClearHistory = () => {
    if (mode === 'demo') {
      setDemoHistory([]);
    } else {
      setLiveHistory([]);
      try {
        localStorage.removeItem(LIVE_HISTORY_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        mode={mode}
        unitName={settings.deviceInfo.unitName}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activePage={activePage}
          mode={mode}
          onToggleMode={handleToggleMode}
          lastUpdated={activeConnection.lastSuccessAt}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-5">
          {/* Explicit DEMO Mode Indicator Banner */}
          {mode === 'demo' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs text-slate-700">
                <FlaskConical className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  <strong className="font-semibold text-amber-800">DEMO MODE:</strong>{' '}
                  Data suhu, status kompresor, dan sumber daya di bawah ini adalah data simulasi—bukan pembacaan sensor fisik ESP32.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleToggleMode('live')}
                className="text-xs font-semibold text-[#0A1E3D] hover:text-sky-700 underline underline-offset-2 whitespace-nowrap"
              >
                Beralih ke Live Mode
              </button>
            </div>
          )}

          {/* Disconnection Notification Banner */}
          {(!activeConnection.connected ||
            activeTelemetry?.esp32_status === 'offline' ||
            activeTelemetry?.sensor_status === 'disconnected') && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900"
            >
              <div className="flex items-center gap-2.5 text-xs">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                <div>
                  <span className="font-semibold">
                    {activeTelemetry?.sensor_status === 'disconnected' &&
                    activeConnection.connected
                      ? 'Gangguan Sensor DS18B20: '
                      : 'Koneksi ESP32 Terputus: '}
                  </span>
                  <span>
                    {activeConnection.lastError ||
                      'Tidak ada data valid dari perangkat. Status tidak akan dikarang hingga koneksi pulih.'}
                  </span>
                </div>
              </div>
              {mode === 'live' && (
                <button
                  type="button"
                  onClick={() => void runLivePoll()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100/60 whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Coba Hubungkan</span>
                </button>
              )}
            </div>
          )}

          {/* Active Page View */}
          {activePage === 'dashboard' && (
            <DashboardPage
              mode={mode}
              isConnected={activeConnection.connected}
              telemetry={activeTelemetry}
              condition={activeCondition}
              realtimeSeries={activeRealtimeSeries}
              compressorMetrics={activeCompressor}
              settings={settings}
              onNavigateControl={() => setActivePage('control')}
              onDemoTogglePower={handleDemoTogglePower}
              onDemoDoorOpen={handleDemoDoorOpen}
              onDemoToggleEsp32={handleDemoToggleEsp32}
            />
          )}

          {activePage === 'control' && (
            <TemperatureControlPage
              mode={mode}
              isConnected={activeConnection.connected}
              telemetry={activeTelemetry}
              condition={activeCondition}
              settings={settings}
              onApplySetpoint={handleApplySetpoint}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              mode={mode}
              records={activeHistory}
              settings={settings}
              onClearHistory={handleClearHistory}
            />
          )}

          {activePage === 'status' && (
            <SystemStatusPage
              mode={mode}
              connection={activeConnection}
              telemetry={activeTelemetry}
              condition={activeCondition}
              settings={settings}
              onRefreshNow={() =>
                mode === 'demo' ? runDemoTick() : void runLivePoll()
              }
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              onSaveSettings={handleSaveSettings}
            />
          )}
        </main>
      </div>
    </div>
  );
}
