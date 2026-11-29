import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Upload,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  LayoutDashboard,
  Globe,
  ShoppingCart,
  Package,
  Landmark,
  BarChart3,
  AlertOctagon,
  CheckSquare,
  Cpu,
  Settings,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { FileImportModal } from '../shared/Common';

export function RaoSyncLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="rsBg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18181B" />
          <stop offset="100%" stopColor="#09090B" />
        </linearGradient>
        <linearGradient id="rsStroke" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#A1A1AA" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="34" height="34" rx="8" fill="url(#rsBg)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      <circle cx="18" cy="18" r="11" stroke="url(#rsStroke)" strokeWidth="1.2" strokeDasharray="4 3" className="animate-orbit-slow" opacity="0.7" />
      <path
        d="M12.5 23.5V12.5H18.5C20.7 12.5 22.2 13.7 22.2 15.6C22.2 17.2 21.1 18.3 19.4 18.6L22.8 23.5H20.1L17.1 18.9H14.7V23.5H12.5ZM14.7 17H18.2C19.3 17 20 16.4 20 15.6C20 14.8 19.3 14.3 18.2 14.3H14.7V17Z"
        fill="#FFFFFF"
      />
      <circle cx="25.5" cy="11.5" r="2.2" fill="#10B981" className="animate-pulse-ring" />
    </svg>
  );
}

const OPS_LINKS = [
  { to: '/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/finance', label: 'Financials', icon: Landmark },
  { to: '/bi', label: 'Analytics', icon: BarChart3 },
];

const GOV_LINKS = [
  { to: '/exceptions', label: 'Exceptions', icon: AlertOctagon },
  { to: '/actions', label: 'Approvals', icon: CheckSquare },
  { to: '/agents', label: 'Agent Telemetry', icon: Cpu },
  { to: '/settings', label: 'System Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'ops' | 'gov' | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const location = useLocation();
  const qc = useQueryClient();

  React.useEffect(() => {
    const handler = () => setImportOpen(true);
    window.addEventListener('raosync:open-import', handler);
    return () => window.removeEventListener('raosync:open-import', handler);
  }, []);

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: api.getHealth,
    refetchInterval: 30000,
  });

  const { data: overview } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: api.getDashboardOverview,
    staleTime: 15000,
  });

  const kpis = overview?.kpis || {};
  const navCls = ({ isActive }: { isActive: boolean }) =>
    `px-2.5 py-1.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors ${
      isActive ? 'bg-white/[0.1] text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
    }`;

  return (
    <div
      className="min-h-screen flex flex-col bg-[#09090B] text-zinc-100 relative overflow-x-clip"
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* Cinematic HD Animated Ambient Background Layer */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <img
          src="/raosync-bg.png"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-50 animate-ambient-bg select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/35 via-[#09090B]/20 to-[#09090B]/80" />
      </div>

      {/* Fixed Horizontal Top Header Navbar */}
      <header className="fixed top-0 inset-x-0 z-50 h-16 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.08] shadow-lg shadow-black/30">
        <div className="max-w-[1440px] mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <RaoSyncLogo size={30} />
            <div className="flex items-baseline gap-1.5">
              <span className="font-semibold tracking-tight text-white text-sm">RAOSYNC</span>
              <span className="text-[10px] font-mono text-emerald-400">OS</span>
            </div>
          </Link>

          {/* Horizontal Top Nav Links (always visible, hover-activated dropdowns) */}
          <nav className="flex items-center gap-0.5 sm:gap-1">
            <NavLink to="/" end className={navCls}>Home</NavLink>
            <NavLink to="/overview" className={navCls}>Overview</NavLink>
            <NavLink to="/workspace" className={navCls}>AI Workspace</NavLink>
            <NavLink to="/research" className={navCls}>Research</NavLink>

            {/* Operations Hover Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('ops')}
              onMouseLeave={() => setOpenMenu(null)}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setOpenMenu(openMenu === 'ops' ? null : 'ops')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap ${
                  OPS_LINKS.some((l) => l.to === location.pathname) || openMenu === 'ops'
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                Operations
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${
                    openMenu === 'ops' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openMenu === 'ops' && (
                <div className="absolute left-0 top-full pt-2 w-56 z-50">
                  <div className="rounded-xl surface-elevated p-1.5 animate-page-enter">
                    {OPS_LINKS.map(({ to, label, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setOpenMenu(null)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          location.pathname === to
                            ? 'bg-white/[0.08] text-white'
                            : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 text-zinc-400" />
                        {label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Governance Hover Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('gov')}
              onMouseLeave={() => setOpenMenu(null)}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setOpenMenu(openMenu === 'gov' ? null : 'gov')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap ${
                  GOV_LINKS.some((l) => l.to === location.pathname) || openMenu === 'gov'
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                Governance
                {(kpis.pending_approvals || 0) > 0 && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300">
                    {kpis.pending_approvals}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${
                    openMenu === 'gov' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openMenu === 'gov' && (
                <div className="absolute right-0 top-full pt-2 w-56 z-50">
                  <div className="rounded-xl surface-elevated p-1.5 animate-page-enter">
                    {GOV_LINKS.map(({ to, label, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setOpenMenu(null)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          location.pathname === to
                            ? 'bg-white/[0.08] text-white'
                            : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 text-zinc-400" />
                        {label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/[0.04] text-zinc-300 border border-white/[0.07]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {health?.database_mode === 'supabase' ? 'Supabase Live' : 'Local DB Live'}
            </span>
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Data</span>
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileOpen && (
          <div className="lg:hidden bg-[#0B0B0E]/95 backdrop-blur-xl border-b border-white/[0.08] px-4 py-3 space-y-1">
            {[
              { to: '/', label: 'Home', icon: Sparkles },
              { to: '/overview', label: 'Overview', icon: LayoutDashboard },
              { to: '/workspace', label: 'AI Workspace', icon: Sparkles },
              { to: '/research', label: 'Market Research', icon: Globe },
              ...OPS_LINKS,
              ...GOV_LINKS,
            ].map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.06]"
              >
                <Icon className="w-4 h-4 text-zinc-400" />
                {label}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Page Body */}
      <main
        key={location.pathname}
        className="relative z-10 flex-1 pt-24 pb-10 px-5 lg:px-8 max-w-[1440px] w-full mx-auto animate-page-enter"
      >
        {children}
      </main>

      {/* Enterprise Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] bg-[#09090B]/90 backdrop-blur-md px-5 lg:px-8 py-5 mt-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-zinc-500">
          <div className="flex items-center gap-2.5">
            <RaoSyncLogo size={18} />
            <span className="font-semibold text-zinc-300">RAOSYNC</span>
            <span>•</span>
            <span>Every business signal. Every critical decision.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/overview" className="hover:text-zinc-200 transition-colors">Overview</Link>
            <Link to="/workspace" className="hover:text-zinc-200 transition-colors">AI Workspace</Link>
            <Link to="/research" className="hover:text-zinc-200 transition-colors">Web Research</Link>
            <Link to="/actions" className="hover:text-zinc-200 transition-colors">Approvals</Link>
            <Link to="/settings" className="hover:text-zinc-200 transition-colors">Settings</Link>
            <span className="text-zinc-600 font-mono">Groq → OpenRouter</span>
          </div>
        </div>
      </footer>

      <FileImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => qc.invalidateQueries()}
      />
    </div>
  );
}
