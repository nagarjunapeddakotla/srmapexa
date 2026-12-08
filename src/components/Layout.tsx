import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  Compass,
  Home,
  LogOut,
  Menu,
  Search,
  Shield,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AppRoute } from '../types/campus';
import { Avatar } from './Avatar';
import { OfflineIndicator, PWAInstallButton } from './PWAWidgets';

interface LayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  globalSearch: string;
  onSearchChange: (val: string) => void;
  unreadNotifications: number;
  children: React.ReactNode;
}

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  accentText: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home, accentBg: 'bg-violet-50', accentText: 'text-violet-700' },
  { id: 'social', label: 'Campus Feed', icon: Users, accentBg: 'bg-blue-50', accentText: 'text-blue-700' },
  { id: 'friends', label: 'Find Friends', icon: UserPlus, accentBg: 'bg-emerald-50', accentText: 'text-emerald-700' },
  { id: 'academics', label: 'Academic Hub', icon: BookOpen, accentBg: 'bg-violet-50', accentText: 'text-violet-700' },
  { id: 'attendance', label: 'Attendance', icon: CheckSquare, accentBg: 'bg-emerald-50', accentText: 'text-emerald-700' },
  { id: 'timetable', label: 'Timetable', icon: Clock, accentBg: 'bg-blue-50', accentText: 'text-blue-700' },
  { id: 'events', label: 'Campus Events', icon: Calendar, accentBg: 'bg-orange-50', accentText: 'text-orange-700' },
  { id: 'essentials', label: 'Essentials', icon: Compass, accentBg: 'bg-blue-50', accentText: 'text-blue-700' },
  { id: 'notifications', label: 'Notifications', icon: Bell, accentBg: 'bg-orange-50', accentText: 'text-orange-700' },
  { id: 'profile', label: 'My Profile', icon: User, accentBg: 'bg-violet-50', accentText: 'text-violet-700' },
];

export const Layout: React.FC<LayoutProps> = ({
  activeRoute,
  onNavigate,
  globalSearch,
  onSearchChange,
  unreadNotifications,
  children,
}) => {
  const { profile, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allItems: NavItem[] = isAdmin
    ? [
        ...NAV_ITEMS,
        { id: 'admin', label: 'Admin Panel', icon: Shield, accentBg: 'bg-rose-50', accentText: 'text-rose-700' },
      ]
    : NAV_ITEMS;

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200/80 bg-[#FAFBFF] px-4 py-5 justify-between">
        <div>
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 px-2.5 py-1.5 text-left"
          >
            <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center font-display font-extrabold text-base">
              A
            </div>
            <span className="font-display font-extrabold text-lg tracking-tight text-slate-900 whitespace-nowrap">
              SRMAPEXA
            </span>
          </button>

          <nav className="mt-6 space-y-1" aria-label="Primary Sidebar Navigation">
            {allItems.map((item) => {
              const Icon = item.icon;
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? `${item.accentBg} ${item.accentText} font-semibold`
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadNotifications > 0 && (
                    <span className="font-mono-nums text-xs font-semibold text-orange-700">
                      {unreadNotifications}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-200/80 space-y-2">
          {profile && (
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-white transition-colors text-left"
            >
              <Avatar name={profile.fullName} src={profile.avatarUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate">{profile.fullName}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {profile.year} · Sec {profile.section}
                </p>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50/70 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar (3-zone contract on desktop, compact <=54px on mobile) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Mobile Brand / Desktop Contextual Title */}
          <div className="flex items-center gap-2.5 lg:hidden shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2"
            >
              <div className="w-7 h-7 rounded-lg bg-violet-600 text-white flex items-center justify-center font-display font-extrabold text-sm">
                A
              </div>
              <span className="font-display font-extrabold text-base text-slate-900 whitespace-nowrap">
                SRMAPEXA
              </span>
            </button>
          </div>

          {/* Search Input Zone */}
          <div className="flex-1 max-w-xl">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    onNavigate('friends');
                  }
                }}
                placeholder="Search students, notes, events, or campus places..."
                aria-label="Search SRMAPEXA"
                className="w-full rounded-xl bg-slate-100/80 border border-transparent focus:border-violet-300 focus:bg-white pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Right Action Zone */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={() => handleNavClick('notifications')}
              aria-label="Open notifications"
              className="relative min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center font-mono-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {profile && (
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                aria-label="Open my profile"
                className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-1 pr-3 transition-colors"
              >
                <Avatar name={profile.fullName} src={profile.avatarUrl} size="sm" />
                <span className="text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                  {profile.fullName.split(' ')[0]}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open campus menu"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-12 max-w-[1240px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="w-72 max-w-full bg-white h-full p-5 flex flex-col justify-between overflow-y-auto shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <span className="font-display font-extrabold text-lg text-slate-900">SRMAPEXA</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-4">
                <PWAInstallButton />
              </div>
              <nav className="mt-4 space-y-1">
                {allItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeRoute === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium ${
                        active ? `${item.accentBg} ${item.accentText} font-semibold` : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'notifications' && unreadNotifications > 0 && (
                        <span className="text-xs font-bold text-orange-600 font-mono-nums">
                          {unreadNotifications}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={logout}
              className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb Navigation Bar (<= 56px height) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 grid grid-cols-5 h-14 pb-safe"
      >
        {[
          { id: 'home' as AppRoute, label: 'Home', icon: Home },
          { id: 'social' as AppRoute, label: 'Feed', icon: Users },
          { id: 'academics' as AppRoute, label: 'Study', icon: BookOpen },
          { id: 'events' as AppRoute, label: 'Events', icon: Calendar },
          { id: 'profile' as AppRoute, label: 'Me', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavClick(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-violet-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
};
