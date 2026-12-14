import React from 'react';
import { Menu, Radio, FlaskConical } from 'lucide-react';
import { NavPage, OperationMode } from '../types/iot';

interface TopBarProps {
  activePage: NavPage;
  mode: OperationMode;
  onToggleMode: (mode: OperationMode) => void;
  lastUpdated: string | null;
  onOpenMobileMenu: () => void;
}

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Dashboard Monitoring',
  control: 'Temperature Control',
  history: 'History & Data Logging',
  status: 'System Status',
  settings: 'Settings',
};

export function formatShortTime(iso: string | null): string {
  if (!iso) return 'Belum ada data';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  mode,
  onToggleMode,
  lastUpdated,
  onOpenMobileMenu,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Page Context & Mobile Menu Button */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-[#0A1E3D] truncate">
              {PAGE_TITLES[activePage]}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Pembaruan terakhir:</span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatShortTime(lastUpdated)}
              </span>
            </div>
          </div>
        </div>

        {/* Zone 2: Explicit Mode Segmented Switch (Demo vs Live) */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Mode sumber data"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => onToggleMode('demo')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                mode === 'demo'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>DEMO</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleMode('live')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                mode === 'live'
                  ? 'bg-[#0A1E3D] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className="h-3.5 w-3.5 shrink-0" />
              <span>Live Mode</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
