import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { TemperatureChart } from '../components/TemperatureChart';
import { OperationMode, SystemSettings, TelemetryDataPoint } from '../types/iot';

interface HistoryPageProps {
  mode: OperationMode;
  records: TelemetryDataPoint[];
  settings: SystemSettings;
  onClearHistory: () => void;
}

const PAGE_SIZE = 10;

function toLocalDateInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  mode,
  records,
  settings,
  onClearHistory,
}) => {
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [chartView, setChartView] = useState<'cabinet' | 'compressor'>('cabinet');

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      const itemDate = toLocalDateInputValue(item.timestamp);
      if (!itemDate) return true;
      if (dateFrom && itemDate < dateFrom) return false;
      if (dateTo && itemDate > dateTo) return false;
      return true;
    });
  }, [records, dateFrom, dateTo]);

  const tableRows = useMemo(() => {
    return [...filteredRecords].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [filteredRecords]);

  const chartSeries = useMemo(() => {
    return [...filteredRecords]
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-80);
  }, [filteredRecords]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = tableRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleDateFromChange = (val: string) => {
    setDateFrom(val);
    setPage(1);
  };

  const handleDateToChange = (val: string) => {
    setDateTo(val);
    setPage(1);
  };

  const handleResetFilter = () => {
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleExportCsv = () => {
    if (tableRows.length === 0) return;

    const headers = [
      'Timestamp',
      'Tanggal',
      'Waktu',
      'Suhu Rata-rata Kulkas (C)',
      'Sensor Kulkas 1 (C)',
      'Sensor Kulkas 2 (C)',
      'Sensor Kompresor (C)',
      'Setpoint (C)',
      'Kompresor',
      'Sumber Energi',
      'Status ESP32',
      'Status Sensor',
      'Status Sistem',
      'Mode',
    ];

    const lines = tableRows.map((row) => {
      const dt = new Date(row.timestamp);
      const dateStr = dt.toLocaleDateString('id-ID');
      const timeStr = dt.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      return [
        row.timestamp,
        dateStr,
        timeStr,
        row.temperature.toFixed(2),
        row.temp_cabinet_1 !== null ? row.temp_cabinet_1.toFixed(2) : '',
        row.temp_cabinet_2 !== null ? row.temp_cabinet_2.toFixed(2) : '',
        row.temp_compressor !== null ? row.temp_compressor.toFixed(1) : '',
        row.setpoint.toFixed(1),
        row.compressor ? 'ON' : 'OFF',
        row.power_source,
        row.esp32_status,
        row.sensor_status,
        row.condition,
        mode === 'demo' ? 'DEMO' : 'LIVE',
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });

    const csvContent = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `riwayat-suhu-kulkas-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Controls */}
      <section
        aria-label="Filter riwayat dan ekspor CSV"
        className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor="filter-date-from"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>Dari Tanggal</span>
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => handleDateFromChange(e.target.value)}
              className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-date-to"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>Sampai Tanggal</span>
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => handleDateToChange(e.target.value)}
              className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:border-sky-600 focus:outline-none"
            />
          </div>

          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={handleResetFilter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onClearHistory}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5 text-slate-500" />
            <span>Bersihkan Log</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={tableRows.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0A1E3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#112d57] disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV ({tableRows.length})</span>
          </button>
        </div>
      </section>

      {/* Historical Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0A1E3D]">
              Grafik Historis Suhu
            </h2>
            <p className="text-xs text-slate-500">
              Tren perubahan suhu tercatat berdasarkan rentang tanggal terpilih
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Pilih grafik historis"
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
              {chartSeries.length} dari {tableRows.length} rekaman
            </div>
          </div>
        </div>
        <TemperatureChart
          data={chartSeries}
          deadband={settings.deadband}
          maxCompressorWarning={settings.maxCompressorTempWarning}
          chartMode={chartView}
          height={260}
          emptyMessage="Tidak ada rekaman suhu pada rentang tanggal yang dipilih."
        />
      </section>

      {/* History Data Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0A1E3D]">
              Tabel Data Logging
            </h2>
            <p className="text-xs text-slate-500">
              Catatan telemetri 3 sensor suhu, aktuator kompresor, sumber daya, dan kondisi sistem
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            Total: {tableRows.length} baris
          </div>
        </div>

        {paginatedRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada data riwayat untuk ditampilkan
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {mode === 'live'
                ? 'Data akan dicatat otomatis setiap kali payload diterima dari ESP32.'
                : 'Ubah filter tanggal atau tunggu pembaruan simulasi demo berikutnya.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">Waktu & Tanggal</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Kulkas 1</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Kulkas 2</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Kompresor (°C)</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Setpoint</th>
                  <th className="px-4 py-3 whitespace-nowrap">Aktuator</th>
                  <th className="px-4 py-3 whitespace-nowrap">Sumber</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status Sistem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRows.map((row) => {
                  const dt = new Date(row.timestamp);
                  const formatted = dt.toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });

                  const statusClass =
                    row.condition === 'Normal'
                      ? 'text-emerald-700'
                      : row.condition === 'Cooling'
                        ? 'text-sky-700'
                        : row.condition === 'Warning'
                          ? 'text-amber-700'
                          : 'text-rose-700';

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {formatted}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0A1E3D] whitespace-nowrap">
                        {row.temp_cabinet_1 !== null
                          ? `${row.temp_cabinet_1.toFixed(1)} °C`
                          : `${row.temperature.toFixed(1)} °C`}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0A1E3D] whitespace-nowrap">
                        {row.temp_cabinet_2 !== null
                          ? `${row.temp_cabinet_2.toFixed(1)} °C`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-amber-700 whitespace-nowrap">
                        {row.temp_compressor !== null
                          ? `${row.temp_compressor.toFixed(1)} °C`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {row.setpoint.toFixed(1)} °C
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            row.compressor ? 'text-sky-700' : 'text-slate-500'
                          }
                        >
                          {row.compressor ? 'ON' : 'OFF'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                        {row.power_source}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${statusClass}`}
                      >
                        {row.condition}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-5 py-3.5 text-xs text-slate-600">
          <div className="font-mono tabular-nums">
            Halaman {safePage} dari {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
