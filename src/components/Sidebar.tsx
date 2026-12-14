import React from 'react';
import {
  Activity,
  History,
  LayoutDashboard,
  Settings,
  Snowflake,
  Thermometer,
  X,
} from 'lucide-react';
import { NavPage, OperationMode } from '../types/iot';

interface SidebarProps {
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  mode: OperationMode;
  unitName: string;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'control', label: 'Temperature Control', icon: Thermometer },
  { id: 'history', label: 'History', icon: History },
  { id: 'status', label: 'System Status', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  mode,
  unitName,
  isOpenMobile,
  onCloseMobile,
}) => {
  const handleNav = (page: NavPage) => {
    onSelectPage(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0A1E3D] text-slate-100 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300">
            <Snowflake className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-white truncate">
              CoolSense
            </div>
            <div className="text-xs text-sky-200/75 truncate">
              ESP32 Thermal IoT
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Menu utama" className="flex-1 space-y-1 px-3 py-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-400 ${
                isActive
                  ? 'bg-sky-500 text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-sky-300/80'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Unit & Mode Summary Footer */}
      <div className="border-t border-white/10 px-5 py-4 space-y-2">
        <div className="text-xs text-sky-200/70 truncate">{unitName}</div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Sumber Data</span>
          <span
            className={`font-mono font-semibold ${
              mode === 'demo' ? 'text-amber-300' : 'text-sky-300'
            }`}
          >
            {mode === 'demo' ? 'DEMO' : 'LIVE ESP32'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-68 max-w-[82vw] h-full shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
