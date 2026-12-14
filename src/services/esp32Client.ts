import {
  Esp32TelemetryPayload,
  PowerSource,
  SensorStatus,
  SystemSettings,
} from '../types/iot';

export interface TelemetryFetchResult {
  ok: boolean;
  data?: Esp32TelemetryPayload;
  error?: string;
  latencyMs?: number;
}

export interface SetpointSendResult {
  ok: boolean;
  error?: string;
}

function normalizeFirebaseUrl(baseUrl: string, token: string, subPath?: string): string {
  const trimmed = baseUrl.trim();
  if (!trimmed) {
    throw new Error('URL Firebase Realtime Database belum dikonfigurasi.');
  }
  const hasJson = trimmed.endsWith('.json');
  let targetUrl = trimmed;
  if (subPath) {
    const cleanBase = hasJson ? trimmed.slice(0, -5).replace(/\/+$/, '') : trimmed.replace(/\/+$/, '');
    targetUrl = `${cleanBase}/${subPath}.json`;
  } else if (!hasJson) {
    targetUrl = `${trimmed.replace(/\/+$/, '')}.json`;
  }
  if (token.trim()) {
    const sep = targetUrl.includes('?') ? '&' : '?';
    targetUrl = `${targetUrl}${sep}auth=${encodeURIComponent(token.trim())}`;
  }
  return targetUrl;
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function parseOptionalSensorStatus(
  val: unknown,
  fallback: SensorStatus
): SensorStatus {
  if (val === undefined || val === null) return fallback;
  const s = String(val).toLowerCase();
  return s === 'connected' || s === 'disconnected' ? s : fallback;
}

export function validateTelemetryPayload(raw: unknown): Esp32TelemetryPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Payload JSON tidak valid atau kosong.');
  }

  const obj = raw as Record<string, unknown>;

  const cab1 = parseOptionalNumber(obj.temp_cabinet_1 ?? obj.temperature_1);
  const cab2 = parseOptionalNumber(obj.temp_cabinet_2 ?? obj.temperature_2);
  const compTemp = parseOptionalNumber(obj.temp_compressor ?? obj.temperature_compressor);

  let temperature = parseOptionalNumber(obj.temperature);
  if (temperature === null) {
    if (cab1 !== null && cab2 !== null) {
      temperature = Number(((cab1 + cab2) / 2).toFixed(2));
    } else if (cab1 !== null) {
      temperature = cab1;
    } else if (cab2 !== null) {
      temperature = cab2;
    }
  }

  const setpoint = Number(obj.setpoint);

  if (temperature === null || Number.isNaN(setpoint)) {
    throw new Error('Field "temperature" (atau temp_cabinet_1/2) dan "setpoint" harus berupa angka.');
  }
  if (typeof obj.compressor !== 'boolean') {
    throw new Error('Field "compressor" harus bertipe boolean (true/false).');
  }

  const powerRaw = String(obj.power_source ?? '').toUpperCase();
  const power_source: PowerSource = powerRaw === 'PLN' ? 'PLN' : 'PLTS';
  if (powerRaw !== 'PLTS' && powerRaw !== 'PLN') {
    throw new Error('Field "power_source" harus bernilai "PLTS" atau "PLN".');
  }

  const esp32Raw = String(obj.esp32_status ?? '').toLowerCase();
  if (esp32Raw !== 'online' && esp32Raw !== 'offline') {
    throw new Error('Field "esp32_status" harus bernilai "online" atau "offline".');
  }

  const sensorRaw = String(obj.sensor_status ?? '').toLowerCase();
  if (sensorRaw !== 'connected' && sensorRaw !== 'disconnected') {
    throw new Error('Field "sensor_status" harus bernilai "connected" atau "disconnected".');
  }

  const timestamp =
    typeof obj.timestamp === 'string' && obj.timestamp.trim()
      ? obj.timestamp
      : new Date().toISOString();

  const wifiRaw = obj.wifi_status ? String(obj.wifi_status).toLowerCase() : undefined;

  return {
    temperature,
    temp_cabinet_1: cab1 ?? temperature,
    temp_cabinet_2: cab2,
    temp_compressor: compTemp,
    setpoint,
    compressor: obj.compressor,
    power_source,
    esp32_status: esp32Raw,
    sensor_status: sensorRaw,
    sensor_1_status: parseOptionalSensorStatus(obj.sensor_1_status, sensorRaw),
    sensor_2_status: parseOptionalSensorStatus(obj.sensor_2_status, sensorRaw),
    sensor_3_status: parseOptionalSensorStatus(obj.sensor_3_status, sensorRaw),
    timestamp,
    wifi_status:
      wifiRaw === 'connected' || wifiRaw === 'disconnected'
        ? wifiRaw
        : esp32Raw === 'online'
          ? 'connected'
          : 'disconnected',
  };
}

export async function fetchEsp32Telemetry(
  settings: SystemSettings,
  timeoutMs = 5000
): Promise<TelemetryFetchResult> {
  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let url = '';
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (settings.apiProtocol === 'firebase_rtdb') {
      url = normalizeFirebaseUrl(settings.firebaseRtdbUrl, settings.authToken);
    } else {
      url = settings.restTelemetryUrl.trim();
      if (!url) {
        return { ok: false, error: 'URL REST API telemetry belum dikonfigurasi.' };
      }
      if (settings.authToken.trim()) {
        headers['Authorization'] = `Bearer ${settings.authToken.trim()}`;
      }
    }

    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `Perangkat merespons HTTP ${res.status} (${res.statusText || 'Error'}).`,
      };
    }

    const json: unknown = await res.json();
    const validated = validateTelemetryPayload(json);
    const latencyMs = Math.round(performance.now() - start);
    return { ok: true, data: validated, latencyMs };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        error: 'Koneksi ke ESP32 timeout. Periksa daya perangkat dan jaringan Wi-Fi.',
      };
    }
    const message =
      err instanceof Error ? err.message : 'Gagal terhubung ke endpoint ESP32.';
    return { ok: false, error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendEsp32Setpoint(
  newSetpoint: number,
  settings: SystemSettings,
  timeoutMs = 5000
): Promise<SetpointSendResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let url = '';
    let method: 'POST' | 'PATCH' = 'POST';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (settings.apiProtocol === 'firebase_rtdb') {
      url = normalizeFirebaseUrl(settings.firebaseRtdbUrl, settings.authToken);
      method = 'PATCH';
    } else {
      url = settings.restSetpointUrl.trim();
      if (!url) {
        return { ok: false, error: 'URL REST API setpoint belum dikonfigurasi.' };
      }
      if (settings.authToken.trim()) {
        headers['Authorization'] = `Bearer ${settings.authToken.trim()}`;
      }
    }

    const res = await fetch(url, {
      method,
      headers,
      body: JSON.stringify({
        setpoint: Number(newSetpoint.toFixed(1)),
        updated_at: new Date().toISOString(),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `Gagal mengirim setpoint: HTTP ${res.status}.`,
      };
    }

    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        error: 'Pengiriman setpoint timeout. ESP32 tidak merespons.',
      };
    }
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan jaringan saat mengirim setpoint.';
    return { ok: false, error: message };
  } finally {
    clearTimeout(timer);
  }
}
