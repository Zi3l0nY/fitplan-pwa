import React from 'react';
import { Cloud, CloudOff, RefreshCw, Settings } from 'lucide-react';

export type SyncUiStatus = 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'error' | 'offline';

interface HeaderProps {
  appName: string;
  onOpenSettings: () => void;
  syncStatus?: SyncUiStatus;
  syncTooltip?: string;
  onTriggerSync?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  appName,
  onOpenSettings,
  syncStatus = 'unconfigured',
  syncTooltip,
  onTriggerSync
}) => {
  return (
    <header className="flex items-center justify-between pt-3 pb-2 px-4">
      <div className="flex items-center gap-2">
        <svg
          width="26"
          height="26"
          viewBox="0 0 128 128"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-hidden="true"
        >
          <path
            d="M104 20C64 20 32 42 27 83C26.2 90 28 97 31.5 101.5L56 77V51C56 48.5 58 46.5 60.5 46.5C63 46.5 65 48.5 65 51V68L70.5 62.5V47C70.5 44.5 72.5 42.5 75 42.5C77.5 42.5 79.5 44.5 79.5 47V59.5C79.5 65.5 74.5 70.5 68.5 70.5H65L38 97.5C43.5 101 51.5 102.5 60.5 101.5C96 97 110 63 104 20Z"
            fill="#196444"
          />
          <path
            d="M21 106L44 83"
            stroke="#196444"
            strokeWidth="10"
            strokeLinecap="round"
          />
        </svg>
        <span className="text-[20px] font-extrabold tracking-tight text-[#16231B]">
          {appName || 'FitPlan'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {syncStatus !== 'unconfigured' && onTriggerSync && (
          <button
            type="button"
            onClick={onTriggerSync}
            disabled={syncStatus === 'syncing'}
            title={syncTooltip || 'Synchronizuj przez GitHub Gist'}
            aria-label="Synchronizuj"
            className={`h-10 px-2.5 rounded-full border flex items-center gap-1.5 text-[11px] font-bold active:scale-95 transition ${
              syncStatus === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : syncStatus === 'offline'
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-[#CFCAC0] bg-[#FAF8F3] text-[#155E42]'
            }`}
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : syncStatus === 'offline' ? (
              <CloudOff className="w-4 h-4" />
            ) : (
              <Cloud className="w-4 h-4" />
            )}
            <span className="hidden xs:inline">
              {syncStatus === 'syncing'
                ? 'Sync...'
                : syncStatus === 'offline'
                  ? 'Offline'
                  : syncStatus === 'error'
                    ? 'Błąd'
                    : 'Sync'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Ustawienia"
          className="w-10 h-10 rounded-full border border-[#CFCAC0] bg-[#FAF8F3] flex items-center justify-center text-[#2B352E] active:scale-95 transition"
        >
          <Settings className="w-5 h-5 stroke-[1.9]" />
        </button>
      </div>
    </header>
  );
};
