import { LogOut, Menu } from 'lucide-react';
import type { AppView, UserDto } from '../api/types';

interface TopNavbarProps {
  view: AppView;
  user: UserDto | null;
  displayName: string;
  dueReviewCount: number;
  mistakeCount: number;
  hasNotebook: boolean;
  onNavigate: (view: AppView) => void;
  onOpenLatestNotebook: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  onOpenMobileSidebar: () => void;
}

export function TopNavbar({
  view,
  user,
  displayName,
  dueReviewCount,
  mistakeCount,
  hasNotebook,
  onNavigate,
  onOpenLatestNotebook,
  onOpenSettings,
  onLogout,
  onOpenMobileSidebar,
}: TopNavbarProps) {
  const effectiveName = displayName || user?.name || 'Guest';

  const tabs: Array<{
    id: string;
    label: string;
    active: boolean;
    badge?: number;
    purpleBadge?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'HOME',
      label: 'Home',
      active: view === 'HOME',
      onClick: () => onNavigate('HOME'),
    },
    {
      id: 'NOTEBOOK',
      label: 'Notebook',
      active: view === 'NOTEBOOK',
      onClick: () => {
        if (hasNotebook) {
          onOpenLatestNotebook();
        } else {
          onNavigate('HOME');
        }
      },
    },
    {
      id: 'REVIEWS',
      label: 'Reviews',
      active: view === 'REVIEWS',
      badge: dueReviewCount > 0 ? dueReviewCount : undefined,
      purpleBadge: true,
      onClick: () => onNavigate('REVIEWS'),
    },
    {
      id: 'MISTAKES',
      label: 'Mistakes',
      active: view === 'MISTAKES',
      badge: mistakeCount > 0 ? mistakeCount : undefined,
      onClick: () => onNavigate('MISTAKES'),
    },
    {
      id: 'SETTINGS',
      label: 'Settings',
      active: false,
      onClick: onOpenSettings,
    },
  ];

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-6">
      {/* Left: Mobile Sidebar Toggle */}
      <div className="flex items-center gap-2 lg:w-[140px]">
        <button
          onClick={onOpenMobileSidebar}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.06] bg-white text-[#111111] shadow-xs transition hover:bg-zinc-50 lg:hidden"
          title="Open menu"
        >
          <Menu className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>

      {/* Center: Floating White Pill Navbar */}
      <nav
        aria-label="Main navigation"
        className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-black/[0.05] bg-white p-1.5 shadow-[0_2px_14px_rgba(0,0,0,0.05)]"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={tab.onClick}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium transition ${
              tab.active
                ? 'bg-[#111111] text-white shadow-xs'
                : 'text-zinc-600 hover:bg-[#F5F3FF] hover:text-[#111111]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold tabular-nums ${
                  tab.active
                    ? 'bg-[#A78BFA]/30 text-[#EDE9FE]'
                    : tab.purpleBadge
                      ? 'bg-[#F3E8FF] text-[#7C3AED]'
                      : 'bg-zinc-100 text-zinc-700'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Right: User & Sign Out Pill */}
      <div className="hidden items-center justify-end gap-2 sm:flex lg:w-[180px]">
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-full border border-black/[0.07] bg-white px-3.5 py-2 text-xs font-medium text-[#111111] shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition hover:bg-[#111111] hover:text-white"
          title={`Sign out (${effectiveName})`}
        >
          <span className="max-w-[90px] truncate">{effectiveName}</span>
          <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
