import { fetchEsp32Telemetry } from './esp32Client';
import { SystemSettings } from '../types/iot';

export async function testEsp32ConnectionAction(
  settings: SystemSettings
): Promise<{ ok: boolean; message: string }> {
  const result = await fetchEsp32Telemetry(settings, 4500);
  if (result.ok && result.data) {
    return {
      ok: true,
      message: `Terhubung (${result.latencyMs ?? 0} ms) · Suhu ${result.data.temperature.toFixed(1)}°C`,
    };
  }
  return {
    ok: false,
    message: result.error || 'Tidak dapat menghubungi endpoint ESP32.',
  };
}
