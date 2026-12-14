import {
  Esp32TelemetryPayload,
  PowerSource,
  SystemSettings,
  TelemetryDataPoint,
  evaluateThermalCondition,
} from '../types/iot';

export interface DemoSimulationState {
  tempCabinet1: number;
  tempCabinet2: number;
  tempCompressor: number;
  setpoint: number;
  compressor: boolean;
  powerSource: PowerSource;
  esp32Online: boolean;
  sensorConnected: boolean;
  tickCount: number;
}

export function createInitialDemoState(defaultSetpoint = 4.0): DemoSimulationState {
  return {
    tempCabinet1: Number((defaultSetpoint + 0.5).toFixed(2)),
    tempCabinet2: Number((defaultSetpoint + 1.1).toFixed(2)),
    tempCompressor: 44.2,
    setpoint: defaultSetpoint,
    compressor: true,
    powerSource: 'PLTS',
    esp32Online: true,
    sensorConnected: true,
    tickCount: 0,
  };
}

/**
 * Simulates physical thermal dynamics for 3 DS18B20 sensors:
 * - Sensor 1 (Dalam Kulkas 1 / Rak Atas dekat evaporator)
 * - Sensor 2 (Dalam Kulkas 2 / Kabin Bawah)
 * - Sensor 3 (Body Kompresor saat mengejar setpoint vs idle)
 */
export function stepDemoSimulation(
  prev: DemoSimulationState,
  ambientLoadBoost = 0
): { nextState: DemoSimulationState; payload: Esp32TelemetryPayload } {
  const nextTick = prev.tickCount + 1;
  const avgCabinet = (prev.tempCabinet1 + prev.tempCabinet2) / 2;
  let compressor = prev.compressor;
  const error = avgCabinet - prev.setpoint;

  if (prev.esp32Online && prev.sensorConnected) {
    if (error >= 0.9) {
      compressor = true;
    } else if (error <= -0.9) {
      compressor = false;
    } else if (!compressor && error > 0.6) {
      compressor = true;
    } else if (compressor && error < -0.6) {
      compressor = false;
    }
  } else {
    compressor = false;
  }

  // Cabinet Sensor 1 responds slightly faster to evaporator cooling
  const coolingRate1 = compressor ? -0.15 : 0.055;
  const coolingRate2 = compressor ? -0.12 : 0.065;
  const jitter1 = (Math.random() - 0.5) * 0.05;
  const jitter2 = (Math.random() - 0.5) * 0.05;

  const nextCab1 = Number(
    Math.max(-2.5, Math.min(18.0, prev.tempCabinet1 + coolingRate1 + ambientLoadBoost * 0.9 + jitter1)).toFixed(2)
  );
  const nextCab2 = Number(
    Math.max(-2.0, Math.min(18.5, prev.tempCabinet2 + coolingRate2 + ambientLoadBoost * 1.1 + jitter2)).toFixed(2)
  );
  const nextAvg = Number(((nextCab1 + nextCab2) / 2).toFixed(2));

  // Compressor body heats up when chasing a lower setpoint (larger positive error => harder work)
  const thermalStress = compressor ? Math.max(0.25, Math.min(0.85, 0.35 + Math.max(0, error) * 0.12)) : -0.45;
  const targetCompCeiling = compressor ? Math.min(68, 48 + Math.max(0, error) * 4.5) : 31.0;
  const pullToward = (targetCompCeiling - prev.tempCompressor) * 0.06;
  const compJitter = (Math.random() - 0.5) * 0.2;
  const nextCompTemp = Number(
    Math.max(28.0, Math.min(78.0, prev.tempCompressor + thermalStress * 0.3 + pullToward + compJitter)).toFixed(1)
  );

  const nextState: DemoSimulationState = {
    ...prev,
    tempCabinet1: nextCab1,
    tempCabinet2: nextCab2,
    tempCompressor: nextCompTemp,
    compressor,
    tickCount: nextTick,
  };

  const nowIso = new Date().toISOString();

  const payload: Esp32TelemetryPayload = {
    temperature: nextAvg,
    temp_cabinet_1: nextCab1,
    temp_cabinet_2: nextCab2,
    temp_compressor: nextCompTemp,
    setpoint: prev.setpoint,
    compressor,
    power_source: prev.powerSource,
    esp32_status: prev.esp32Online ? 'online' : 'offline',
    sensor_status: prev.sensorConnected ? 'connected' : 'disconnected',
    sensor_1_status: prev.sensorConnected ? 'connected' : 'disconnected',
    sensor_2_status: prev.sensorConnected ? 'connected' : 'disconnected',
    sensor_3_status: prev.sensorConnected ? 'connected' : 'disconnected',
    wifi_status: prev.esp32Online ? 'connected' : 'disconnected',
    timestamp: nowIso,
  };

  return { nextState, payload };
}

export function generateInitialDemoHistory(
  settings: SystemSettings,
  count = 42
): TelemetryDataPoint[] {
  const points: TelemetryDataPoint[] = [];
  const now = Date.now();
  let cab1 = settings.defaultSetpoint + 0.9;
  let cab2 = settings.defaultSetpoint + 1.5;
  let compTemp = 45.0;
  let comp = true;
  const sp = settings.defaultSetpoint;

  for (let i = count - 1; i >= 0; i--) {
    const offsetMinutes = i < 18 ? i * 15 : (i - 18) * 90 + 300;
    const ts = new Date(now - offsetMinutes * 60 * 1000);
    const hour = ts.getHours();
    const powerSource: PowerSource = hour >= 6 && hour <= 17 ? 'PLTS' : 'PLN';

    const avg = (cab1 + cab2) / 2;
    const err = avg - sp;
    if (err >= 0.9) comp = true;
    else if (err <= -0.8) comp = false;

    cab1 = Number(
      Math.max(0.1, Math.min(11.5, cab1 + (comp ? -0.36 : 0.24) + (Math.random() - 0.5) * 0.14)).toFixed(2)
    );
    cab2 = Number(
      Math.max(0.3, Math.min(12.0, cab2 + (comp ? -0.32 : 0.27) + (Math.random() - 0.5) * 0.14)).toFixed(2)
    );
    const nextAvg = Number(((cab1 + cab2) / 2).toFixed(2));

    compTemp = Number(
      Math.max(
        30.0,
        Math.min(68.0, compTemp + (comp ? 1.4 : -1.2) + (Math.random() - 0.5) * 0.6)
      ).toFixed(1)
    );

    const condition = evaluateThermalCondition(
      nextAvg,
      sp,
      comp,
      'online',
      'connected',
      settings,
      compTemp
    );

    points.push({
      id: `demo-hist-${i}-${ts.getTime()}`,
      timestamp: ts.toISOString(),
      temperature: nextAvg,
      temp_cabinet_1: cab1,
      temp_cabinet_2: cab2,
      temp_compressor: compTemp,
      setpoint: sp,
      compressor: comp,
      power_source: powerSource,
      esp32_status: 'online',
      sensor_status: 'connected',
      condition,
    });
  }

  return points;
}
