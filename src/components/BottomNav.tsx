import React from 'react';
import { BookOpen, CalendarDays, Home, ShoppingBasket, TrendingUp } from 'lucide-react';
import { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  shoppingBadgeCount?: number;
}

const NAV_ITEMS: { id: TabId; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'today', label: 'Dziś', Icon: Home },
  { id: 'plan', label: 'Plan', Icon: CalendarDays },
  { id: 'shopping', label: 'Zakupy', Icon: ShoppingBasket },
  { id: 'recipes', label: 'Przepisy', Icon: BookOpen },
  { id: 'progress', label: 'Postępy', Icon: TrendingUp }
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  shoppingBadgeCount
}) => {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#FAF9F5]/95 backdrop-blur-md border-t border-[#E6E2D6] nav-safe">
      <div className="max-w-md mx-auto grid grid-cols-5 px-2 pt-2 pb-2">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition ${
                active ? 'text-[#155E42]' : 'text-[#4E5851] hover:text-[#1D2821]'
              }`}
            >
              <div className="relative">
                <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.3]' : 'stroke-[1.85]'}`} />
                {id === 'shopping' && !!shoppingBadgeCount && shoppingBadgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#155E42] text-white text-[10px] font-bold flex items-center justify-center">
                    {shoppingBadgeCount > 99 ? '99+' : shoppingBadgeCount}
                  </span>
                )}
              </div>
              <span className={`text-[11px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
