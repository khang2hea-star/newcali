import type { ViewId } from '../types/training';

interface TopBarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  onOpenToday: () => void;
}

const NAV_ITEMS: { id: ViewId; label: string }[] = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'workout', label: 'Lịch tuần' },
  { id: 'arena', label: 'Arena 1v1' },
  { id: 'journal', label: 'Nhật ký' },
  { id: 'advice', label: 'Góc góp ý' },
];

export function TopBar({ activeView, onSelectView, onOpenToday }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#F6F7F6]/95 backdrop-blur-sm border-b border-[#DFE4DF]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('overview')}
          className="font-display text-lg font-bold tracking-tight text-[#171C19] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] focus-visible:ring-offset-2 rounded"
        >
          Cân Đối
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] focus-visible:ring-offset-2 rounded-sm ${
                  isActive
                    ? 'text-[#171C19] border-[#1E563B]'
                    : 'text-[#525D56] border-transparent hover:text-[#171C19]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={onOpenToday}
          className="px-4 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] focus-visible:ring-offset-2"
        >
          Buổi hôm nay
        </button>
      </div>

      {/* Compact mobile nav bar staying well under 15% viewport height */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden flex items-center justify-around border-t border-[#E6EBE6] px-2 bg-[#F6F7F6]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] px-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#1E563B] border-[#1E563B]'
                  : 'text-[#525D56] border-transparent hover:text-[#171C19]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
