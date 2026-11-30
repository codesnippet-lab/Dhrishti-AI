import React, { useState } from 'react';
import {
  Bell,
  BrainCircuit,
  Camera,
  Compass,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Mic,
  Play,
  Search,
  Settings,
  Shield,
  User,
  X,
} from 'lucide-react';
import { AppPage, useDrishti } from '../context/DrishtiContext';
import { GuidedDemoDrawer } from './GuidedDemoDrawer';

interface AppShellProps {
  children: React.ReactNode;
}

const PAGE_TITLES: Record<AppPage, string> = {
  landing: 'Civic Reporting Platform',
  auth: 'Sign In & Registration',
  dashboard: 'Citizen Dashboard',
  'report-voice': 'Voice-Based Issue Reporting',
  'report-image': 'Image-Based Issue Reporting',
  map: 'Civic Issue Map',
  explore: 'Explore Nearby Issues',
  track: 'Complaint Details & Tracking',
  notifications: 'Notifications',
  profile: 'Citizen Profile',
  admin: 'Administrator Dashboard',
  insights: 'AI Civic Insights',
  settings: 'Settings',
};

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    page,
    navigate,
    user,
    notifications,
    logout,
    loginDemo,
    toasts,
    dismissToast,
    setGuidedDemoOpen,
    guidedDemoOpen,
  } = useDrishti();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: Array<{
    id: AppPage;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Citizen Dashboard', icon: LayoutDashboard },
    { id: 'report-voice', label: 'Voice Report', icon: Mic },
    { id: 'report-image', label: 'Image Report', icon: Camera },
    { id: 'map', label: 'Civic Map', icon: MapIcon },
    { id: 'explore', label: 'Explore Nearby', icon: Compass },
    { id: 'track', label: 'Track Complaint', icon: Search },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { id: 'insights', label: 'AI Civic Insights', icon: BrainCircuit },
    { id: 'admin', label: 'Admin Console', icon: Shield },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Landing Page uses strict 3-zone Top Bar Contract
  if (page === 'landing') {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="text-xl font-bold tracking-tight text-white font-display whitespace-nowrap shrink-0 cursor-pointer"
            >
              Drishti
            </button>

            {/* Zone 2: 4 concise single-line nav links */}
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
              <button
                type="button"
                onClick={() => navigate('report-voice')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voice Report
              </button>
              <button
                type="button"
                onClick={() => navigate('map')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Live Map
              </button>
              <button
                type="button"
                onClick={() => navigate('track')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track ID
              </button>
              <button
                type="button"
                onClick={() => navigate('explore')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Issues
              </button>
            </nav>

            {/* Zone 3: 1 primary CTA */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setGuidedDemoOpen(true);
                  if (!user) loginDemo('citizen');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try Demo
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>
        <ToastStack toasts={toasts} dismissToast={dismissToast} />
        <GuidedDemoDrawer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-slate-950 text-slate-200 border-r border-slate-900 shrink-0">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="text-xl font-bold tracking-tight text-white font-display whitespace-nowrap cursor-pointer"
          >
            Drishti
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <button
            type="button"
            onClick={() => setGuidedDemoOpen(!guidedDemoOpen)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {guidedDemoOpen ? 'Hide Guided Demo' : 'Guided Hackathon Demo'}
          </button>

          {user ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {user.role === 'admin' ? 'Administrator' : 'Citizen'}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In / Demo Accounts
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-slate-950 text-slate-200 flex flex-col h-full">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
              <button
                type="button"
                onClick={() => {
                  navigate('landing');
                  setMobileMenuOpen(false);
                }}
                className="text-lg font-bold text-white font-display cursor-pointer"
              >
                Drishti
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      navigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 space-y-2">
              <button
                type="button"
                onClick={() => {
                  loginDemo('citizen');
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2 px-3 rounded-lg bg-slate-900 text-xs font-medium text-white border border-slate-700 cursor-pointer"
              >
                Demo Citizen Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  loginDemo('admin');
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2 px-3 rounded-lg bg-blue-600 text-xs font-medium text-white cursor-pointer"
              >
                Demo Admin Mode
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="text-slate-500 hover:text-slate-900 hidden sm:inline cursor-pointer whitespace-nowrap"
              >
                Drishti
              </button>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate font-display">
                {PAGE_TITLES[page]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('report-voice')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              Report Issue
            </button>

            <button
              type="button"
              onClick={() => navigate('auth')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? (
                <>
                  <span className="truncate max-w-[120px]">{user.name}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-blue-600 font-semibold">
                    {user.role === 'admin' ? 'Admin' : 'Citizen'}
                  </span>
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ToastStack toasts={toasts} dismissToast={dismissToast} />
      <GuidedDemoDrawer />
    </div>
  );
};

const ToastStack: React.FC<{
  toasts: Array<{ id: string; type: 'success' | 'error' | 'info'; message: string }>;
  dismissToast: (id: string) => void;
}> = ({ toasts, dismissToast }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 left-4 z-50 space-y-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg shadow-lg border text-xs font-medium ${
            t.type === 'error'
              ? 'bg-red-950 text-white border-red-800'
              : t.type === 'success'
              ? 'bg-slate-950 text-white border-teal-700'
              : 'bg-white text-slate-900 border-slate-200'
          }`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
