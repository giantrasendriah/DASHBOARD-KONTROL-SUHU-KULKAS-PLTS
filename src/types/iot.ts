export type NavPage =
  | 'dashboard'
  | 'control'
  | 'history'
  | 'status'
  | 'settings';

export type OperationMode = 'demo' | 'live';
export type ApiProtocol = 'rest' | 'firebase_rtdb';
export type PowerSource = 'PLTS' | 'PLN';
export type Esp32Status = 'online' | 'offline';
export type SensorStatus = 'connected' | 'disconnected';
export type WifiStatus = 'connected' | 'disconnected';
export type ThermalCondition = 'Cooling' | 'Normal' | 'Warning' | 'Offline';

export interface Esp32TelemetryPayload {
  temperature: number;
  temp_cabinet_1?: number | null;
  temp_cabinet_2?: number | null;
  temp_compressor?: number | null;
  setpoint: number;
  compressor: boolean;
  power_source: PowerSource;
  esp32_status: Esp32Status;
  sensor_status: SensorStatus;
  sensor_1_status?: SensorStatus;
  sensor_2_status?: SensorStatus;
  sensor_3_status?: SensorStatus;
  timestamp: string;
  wifi_status?: WifiStatus;
}

export interface TelemetryDataPoint {
  id: string;
  timestamp: string;
  temperature: number;
  temp_cabinet_1: number | null;
  temp_cabinet_2: number | null;
  temp_compressor: number | null;
  setpoint: number;
  compressor: boolean;
  power_source: PowerSource;
  esp32_status: Esp32Status;
  sensor_status: SensorStatus;
  condition: ThermalCondition;
}

export interface CompressorMetrics {
  isOn: boolean;
  currentOnDurationSec: number;
  totalRuntimeSec: number;
  cycleCount: number;
}

export interface ConnectionState {
  connected: boolean;
  lastSuccessAt: string | null;
  lastError: string | null;
  isFetching: boolean;
}

export interface SystemSettings {
  mode: OperationMode;
  defaultSetpoint: number;
  minTempWarning: number;
  maxTempWarning: number;
  maxCompressorTempWarning: number;
  deadband: number;
  pollingIntervalSec: number;
  apiProtocol: ApiProtocol;
  restTelemetryUrl: string;
  restSetpointUrl: string;
  firebaseRtdbUrl: string;
  authToken: string;
  deviceInfo: {
    unitName: string;
    deviceId: string;
    boardModel: string;
    firmwareVersion: string;
    location: string;
  };
  sensorInfo: {
    sensorModel: string;
    interfaceType: string;
    gpioPin: string;
    resolutionBits: number;
    calibrationOffset: number;
  };
}

export const DEFAULT_SETTINGS: SystemSettings = {
  mode: 'demo',
  defaultSetpoint: 4.0,
  minTempWarning: 1.0,
  maxTempWarning: 8.0,
  maxCompressorTempWarning: 65.0,
  deadband: 1.0,
  pollingIntervalSec: 2,
  apiProtocol: 'rest',
  restTelemetryUrl: 'http://192.168.1.100/api/telemetry',
  restSetpointUrl: 'http://192.168.1.100/api/setpoint',
  firebaseRtdbUrl: 'https://your-project-default-rtdb.firebaseio.com/refrigerator.json',
  authToken: '',
  deviceInfo: {
    unitName: 'Mini Refrigerator Lab-01',
    deviceId: 'ESP32-REF-001',
    boardModel: 'ESP32-WROOM-32D',
    firmwareVersion: 'FuzzyCtrl-1.4',
    location: 'Ruang Instrumentasi · Panel Surya',
  },
  sensorInfo: {
    sensorModel: '3× DS18B20 Waterproof',
    interfaceType: '1-Wire Bus Digital',
    gpioPin: 'GPIO 4 (Multi-Drop)',
    resolutionBits: 12,
    calibrationOffset: 0.0,
  },
};

export function evaluateThermalCondition(
  temperature: number | null,
  setpoint: number | null,
  compressor: boolean | null,
  esp32Status: Esp32Status | null,
  sensorStatus: SensorStatus | null,
  settings: SystemSettings,
  compressorTemp?: number | null
): ThermalCondition {
  if (
    esp32Status !== 'online' ||
    sensorStatus !== 'connected' ||
    temperature === null ||
    setpoint === null
  ) {
    return 'Offline';
  }
  if (
    temperature < settings.minTempWarning ||
    temperature > settings.maxTempWarning ||
    (compressorTemp !== null &&
      compressorTemp !== undefined &&
      compressorTemp >= (settings.maxCompressorTempWarning ?? 65))
  ) {
    return 'Warning';
  }
  const error = temperature - setpoint;
  if (compressor && error > 0.2) {
    return 'Cooling';
  }
  if (Math.abs(error) <= settings.deadband) {
    return 'Normal';
  }
  if (error > settings.deadband) {
    return compressor ? 'Cooling' : 'Warning';
  }
  return 'Normal';
}
