import React from 'react';
import { AlertCircle, Check, X } from 'lucide-react';
import { OperationMode } from '../types/iot';

interface ConfirmSetpointModalProps {
  isOpen: boolean;
  currentSetpoint: number;
  pendingSetpoint: number;
  deadband: number;
  mode: OperationMode;
  isSending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmSetpointModal: React.FC<ConfirmSetpointModalProps> = ({
  isOpen,
  currentSetpoint,
  pendingSetpoint,
  deadband,
  mode,
  isSending,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  const delta = pendingSetpoint - currentSetpoint;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-setpoint-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="confirm-setpoint-title"
                className="text-base font-semibold text-[#0A1E3D]"
              >
                Konfirmasi Perubahan Setpoint
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === 'demo'
                  ? 'Target: Simulator Demo ESP32'
                  : 'Target: Perangkat ESP32 (Live)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSending}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div>
            <div className="text-xs text-slate-500">Setpoint Saat Ini</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-700">
              {currentSetpoint.toFixed(1)} °C
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Setpoint Baru</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-sky-700">
              {pendingSetpoint.toFixed(1)} °C
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span>Perubahan target suhu</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {delta >= 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)} °C
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Rentang deadband kontrol (±{deadband.toFixed(1)}°C)</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {Math.max(0, pendingSetpoint - deadband).toFixed(1)} –{' '}
              {(pendingSetpoint + deadband).toFixed(1)} °C
            </span>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          ESP32 akan menerima nilai setpoint baru dan menjalankan pengambilan keputusan ON/OFF kompresor secara mandiri berdasarkan logika fuzzy.
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSending}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0A1E3D] px-4 py-2 text-sm font-medium text-white hover:bg-[#112d57] disabled:opacity-60 whitespace-nowrap"
          >
            <Check className="h-4 w-4" />
            <span>{isSending ? 'Mengirim...' : 'Konfirmasi & Terapkan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
