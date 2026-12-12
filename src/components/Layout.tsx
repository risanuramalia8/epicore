import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { SIDEBAR_MENU } from '../config/navigation';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, updateProdiDoc } from '../firebase';
import {
  INSTITUTION_NAME,
  type NotificationItem,
  PROGRAM_NAME,
} from '../types/prodi';
import { ProdiLogo } from './ui/DataControls';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    firebaseUser,
    userAccount,
    profile,
    settings,
    activeAcademicYear,
    activeReportingPeriod,
    periodSource,
    signOut,
    isActiveStaff,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!isActiveStaff || !firebaseUser?.uid) return;
    const q = query(
      collection(db, 'notifications'),
      where('targetUid', '==', firebaseUser.uid),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as NotificationItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );
    return unsub;
  }, [isActiveStaff, firebaseUser?.uid]);

  const activeNav = SIDEBAR_MENU.find(
    (item) =>
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname.startsWith(item.path)
  );

  const toggleSub = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAsRead = async (item: NotificationItem) => {
    if (item.isRead) return;
    await updateProdiDoc('notifications', item.id, { isRead: true });
  };

  const logoSize = settings?.logoSize || 'medium';
  const kaprodiLabel = profile?.kaprodiName || 'Kaprodi: Belum diatur';
  const academicYearLabel = activeAcademicYear;
  const reportingPeriodLabel = activeReportingPeriod;
  const periodTooltip =
    periodSource === 'kalender'
      ? 'Sinkron otomatis dari Kalender Akademik'
      : 'Menggunakan pengaturan manual Profil / Pengaturan';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#524187] text-white select-none">
      {/* Brand Header inside Sidebar */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        {!collapsed ? (
          <div className="flex flex-col gap-2 min-w-0">
            <div className="inline-flex items-center justify-center w-fit bg-transparent">
              <img
                src="/assets/aistudio/logo_polkesbang_transparent.png"
                alt={`Logo Resmi ${INSTITUTION_NAME}`}
                className="h-14 w-auto object-contain bg-transparent shrink-0"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide text-white truncate">
                PRODI MANAGEMENT SYSTEM
              </p>
              <p className="text-[11px] text-[#DEC5FB] truncate">{PROGRAM_NAME}</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg p-1.5 mx-auto">
            <ProdiLogo size="small" className="h-5" />
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          title={collapsed ? 'Buka sidebar' : 'Ciutkan sidebar'}
          aria-label={collapsed ? 'Buka sidebar' : 'Ciutkan sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {SIDEBAR_MENU.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path);
          const isExpanded = Boolean(expandedKeys[item.key] || (isActive && item.subMenus));

          return (
            <div key={item.key}>
              <div
                className={`flex items-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[#8E58B8] text-white font-medium'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Link
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 flex-1 min-w-0 px-3 py-2 text-[13px] ${
                    collapsed ? 'justify-center px-2' : ''
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
                {!collapsed && item.subMenus && (
                  <button
                    type="button"
                    onClick={() => toggleSub(item.key)}
                    className="p-2 text-white/70 hover:text-white cursor-pointer"
                    aria-label={`Toggle submenu ${item.label}`}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              {!collapsed && item.subMenus && isExpanded && (
                <div className="mt-0.5 ml-6 pl-3 border-l border-white/15 space-y-0.5">
                  {item.subMenus.map((sub) => {
                    const currentFull = `${location.pathname}${location.search}`;
                    const subActive = currentFull === sub.path;
                    return (
                      <button
                        key={sub.path}
                        type="button"
                        onClick={() => {
                          navigate(sub.path);
                          setMobileOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer truncate ${
                          subActive
                            ? 'text-[#DEC5FB] font-semibold bg-white/10'
                            : 'text-white/70 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {sub.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      {!collapsed && (
        <div className="p-3.5 border-t border-white/10 text-[11px] text-white/70 space-y-0.5">
          <p className="font-medium text-white truncate">{INSTITUTION_NAME}</p>
          <p className="truncate">T.A {academicYearLabel}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F7FB] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-[#302B3A]/40"
            onClick={() => setMobileOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="m-4 p-2 rounded-lg bg-white text-[#302B3A]"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#EAE6F0] px-4 lg:px-7 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#EAE6F0] text-[#302B3A]"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-4 h-4" />
              </button>

              <ProdiLogo size={logoSize} className="hidden sm:block" />

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#77727F] truncate">
                  <span>{PROGRAM_NAME}</span>
                  <span aria-hidden="true">/</span>
                  <span className="text-[#524187] font-medium truncate">
                    {activeNav?.label || 'Dashboard'}
                  </span>
                </div>
                <div
                  className="hidden md:flex items-center gap-2 text-[11px] text-[#77727F] mt-0.5"
                  title={periodTooltip}
                >
                  <span className="truncate">{kaprodiLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">T.A {academicYearLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{reportingPeriodLabel}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative p-2 rounded-lg border border-[#EAE6F0] text-[#302B3A] hover:bg-[#F8F7FB] transition-colors cursor-pointer"
                  aria-label="Notifikasi"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#8E58B8] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-[#EAE6F0] rounded-xl shadow-lg p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-[#EAE6F0]">
                      <span className="text-xs font-semibold text-[#302B3A]">Notifikasi</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[#77727F] hover:text-[#302B3A] cursor-pointer"
                      >
                        Tutup
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-[#EAE6F0]">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#77727F]">
                          Belum ada notifikasi.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void markAsRead(n)}
                            className={`w-full text-left py-2.5 px-1.5 hover:bg-[#F8F7FB] transition-colors cursor-pointer ${
                              n.isRead ? 'opacity-65' : ''
                            }`}
                          >
                            <p className="text-xs font-semibold text-[#302B3A]">{n.title}</p>
                            <p className="text-[11px] text-[#77727F] mt-0.5">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Profile & Logout */}
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-xs font-semibold text-[#302B3A] max-w-[160px] truncate">
                  {userAccount?.displayName || firebaseUser?.displayName || 'Pengguna'}
                </span>
                <span className="text-[11px] text-[#77727F]">
                  {userAccount?.role || 'Super Admin'}
                </span>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium text-[#302B3A] hover:bg-[#F8F7FB] transition-colors cursor-pointer whitespace-nowrap"
                title="Keluar dari sistem"
              >
                <LogOut className="w-3.5 h-3.5 text-[#77727F]" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-7 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
