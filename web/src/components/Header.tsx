import { useState, useEffect, useRef, memo } from "react";
import {
  WavesHorizontal,
  Bell,
  Menu,
  X,
  LogOut,
  Settings,
  User,
  Send,
  AlertTriangle,
  Wrench,
  RefreshCw,
} from "lucide-react";

import { Navigation, MobileNavigation } from "./Navigation";
import { useNavigate, Link } from "react-router-dom";
import { getCurrentUser, logout } from "../services/authApi";
import type { User as UserType } from "../types/User";
import { getRoleLabel } from "../lib/rolePermissions";
import { useHeaderNotifications } from "../hooks/useHeaderNotifications";
import { formatVietnamDateTime } from "../utils/date";
import { localizeMetricTextVi } from "../utils/metricStatus";

const Header = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserType | null>(getCurrentUser());
  const navigate = useNavigate();

  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);

  const {
    alerts,
    maintenanceDevices,
    totalCount,
    loading: notificationsLoading,
    latestToast,
    dismissToast,
    refresh: refreshNotifications,
  } = useHeaderNotifications(currentUser, isNotificationsOpen);

  useEffect(() => {
    const handleStorageUpdate = () => {
      setCurrentUser(getCurrentUser());
    };

    const handleAuthCleared = () => {
      setCurrentUser(null);
    };

    window.addEventListener("storage", handleStorageUpdate);
    window.addEventListener("auth-cleared", handleAuthCleared);

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen((prev) => (prev ? false : prev));
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setIsNotificationsOpen((prev) => (prev ? false : prev));
      }
      if (mobileNavRef.current && !mobileNavRef.current.contains(target)) {
        setIsOpen((prev) => (prev ? false : prev));
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        setIsNotificationsOpen(false);
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("storage", handleStorageUpdate);
      window.removeEventListener("auth-cleared", handleAuthCleared);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Only listen to scroll to close dropdowns when scrolling outside the open dropdowns
  useEffect(() => {
    if (!isProfileOpen && !isNotificationsOpen && !isOpen) return;
    const handleScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (
        target &&
        (notificationsRef.current?.contains(target) ||
          profileRef.current?.contains(target) ||
          mobileNavRef.current?.contains(target))
      ) {
        return;
      }
      setIsProfileOpen(false);
      setIsNotificationsOpen(false);
      setIsOpen(false);
    };
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [isProfileOpen, isNotificationsOpen, isOpen]);
  return (
    <header className="sticky top-0 z-50 w-full bg-[var(--surface)] border-b border-[var(--border)] shadow-xs">
      {/* ================= HEADER ================= */}
      <div
        className="relative z-40 flex h-14 sm:h-16 w-full items-center justify-between gap-2 sm:gap-4 px-4 sm:px-6 bg-[var(--surface)]">
        {/* ================= LOGO ================= */}
        <Link to="/" className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
          <div className="flex shrink-0 items-center gap-2">
            <WavesHorizontal
              className="h-5 w-5 text-[var(--brand)]" />

            <span className="text-base font-bold text-[var(--text-heading)] sm:text-lg tracking-tight">AquaSense</span>

            <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-[var(--brand-subtle)] text-[var(--brand-on-subtle)]">IoT</span>
          </div>
        </Link>

        {/* ================= DESKTOP NAVIGATION ================= */}
        <div className="hidden items-center justify-center lg:flex px-2 flex-1 min-w-0">
          <Navigation />
        </div>

        {/* ================= RIGHT SIDE (USER & NOTIFICATIONS) ================= */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* ================= NOTIFICATION BELL ================= */}
          {currentUser && (
            <div ref={notificationsRef} className="relative flex items-center">
              <button
                type="button"
                aria-expanded={isNotificationsOpen}
                aria-label={`Thông báo cảnh báo${totalCount > 0 ? ` (${totalCount} chưa xử lý)` : ""}`}
                onClick={() => {
                  setIsNotificationsOpen((prev) => !prev);
                  setIsProfileOpen(false);
                  setIsOpen(false);
                }}
                className={`relative flex h-11 w-11 lg:h-9 lg:w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                  isNotificationsOpen
                    ? "border-[var(--panel-border-strong)] bg-[var(--brand-subtle)] text-[var(--brand-on-subtle)]"
                    : "border-transparent text-[var(--text-body)] hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)]"
                }`}
              >
                <Bell className="h-5 w-5" />
                {totalCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger-bg)] text-[var(--danger-fg)] text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
                    {totalCount > 99 ? "99+" : totalCount}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-[var(--bg-overlay)]"
                    onClick={() => setIsNotificationsOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="region"
                    aria-label="Danh sách cảnh báo và sự cố"
                    className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl text-left"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 bg-[var(--surface-sunken)]">
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-heading)]">
                          Thông báo & Sự cố
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {totalCount > 0
                            ? `${alerts.length} cảnh báo · ${maintenanceDevices.length} thiết bị bảo trì`
                            : "Không có mục chờ xử lý"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={refreshNotifications}
                        disabled={notificationsLoading}
                        aria-label="Làm mới thông báo"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--panel-highlight)] transition cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={15} className={notificationsLoading ? "animate-spin" : ""} />
                      </button>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[var(--divider)] custom-scrollbar">
                      {maintenanceDevices.length === 0 && alerts.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                          Tất cả ao nuôi và thiết bị đang ổn định.
                        </div>
                      ) : (
                        <>
                          {maintenanceDevices.slice(0, 5).map((dev) => {
                            const devId = dev.deviceId || dev.id || "";
                            return (
                            <Link
                              key={`dev-${devId}`}
                              to={devId ? `/devices?deviceId=${encodeURIComponent(devId)}` : "/devices"}
                              onClick={() => setIsNotificationsOpen(false)}
                              className="flex items-start gap-2.5 px-4 py-3 hover:bg-[var(--panel-highlight)] transition"
                            >
                              <Wrench size={15} className="mt-0.5 shrink-0 text-[var(--warning)]" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-[var(--text-heading)] truncate">
                                  Thiết bị bảo trì: {dev.deviceName || dev.name}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                                  {dev.macAddress ? `MAC: ${dev.macAddress}` : "Cần kiểm tra thiết bị"}
                                </p>
                              </div>
                            </Link>
                            );
                          })}

                          {alerts.slice(0, 6).map((al) => {
                            const alertId = al.alertId || al.id || "";
                            const isCritical = String(al.alertLevel || al.level || "").toUpperCase() === "CRITICAL";
                            return (
                              <Link
                                key={`alert-${alertId}`}
                                to={alertId ? `/alerts?alertId=${encodeURIComponent(alertId)}` : "/alerts"}
                                onClick={() => setIsNotificationsOpen(false)}
                                className="flex items-start gap-2.5 px-4 py-3 hover:bg-[var(--panel-highlight)] transition"
                              >
                                <AlertTriangle
                                  size={15}
                                  className={`mt-0.5 shrink-0 ${isCritical ? "text-[var(--critical)]" : "text-[var(--warning)]"}`}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-[var(--text-heading)] line-clamp-2">
                                    {localizeMetricTextVi(al.title || al.message) || "Cảnh báo thông số nước"}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                                    {al.pondName ? `${al.pondName} · ` : ""}
                                    {al.createdAt ? formatVietnamDateTime(al.createdAt) : ""}
                                  </p>
                                </div>
                              </Link>
                            );
                          })}
                        </>
                      )}
                    </div>

                    <div className="grid grid-cols-2 border-t border-[var(--border)] bg-[var(--surface-sunken)] text-xs font-semibold">
                      <Link
                        to="/alerts"
                        onClick={() => setIsNotificationsOpen(false)}
                        className="py-2.5 text-center text-[var(--brand-on-subtle)] hover:bg-[var(--panel-highlight)] transition border-r border-[var(--border)]"
                      >
                        Xem cảnh báo
                      </Link>
                      <Link
                        to="/devices"
                        onClick={() => setIsNotificationsOpen(false)}
                        className="py-2.5 text-center text-[var(--text-body)] hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)] transition"
                      >
                        Xem thiết bị
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= USER PROFILE ================= */}
          <div ref={profileRef} className="relative flex items-center gap-2">
            <button
              type="button"
              aria-expanded={isProfileOpen}
              aria-label="Mở menu tài khoản"
              onClick={() => {
                setIsProfileOpen((prev) => !prev);
                setIsNotificationsOpen(false);
                setIsOpen(false);
              }}
              className="flex min-h-[44px] min-w-[44px] lg:min-h-0 lg:min-w-0 items-center justify-center gap-2 rounded-xl p-1 transition hover:bg-[var(--panel-highlight)] cursor-pointer"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-semibold text-[var(--text-on-accent)] text-xs uppercase">
                {currentUser?.fullName
                  ? currentUser.fullName
                      .split(" ")
                      .map((n) => n[0])
                      .slice(-2)
                      .join("")
                  : "?"}
              </div>

              <div className="hidden 2xl:block text-left">
                <p className="text-xs font-semibold text-[var(--text-primary)] leading-tight">
                  {currentUser?.fullName || "Chưa đăng nhập"}
                </p>
                <p className="text-[10px] text-[var(--text-muted)] leading-tight">
                  {getRoleLabel(currentUser?.role)}
                </p>
              </div>
            </button>
            {/* Profile Dropdown */}
            {isProfileOpen && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-[var(--bg-overlay)]"
                  onClick={() => setIsProfileOpen(false)}
                  aria-hidden="true"
                />
                <div
                  className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-xl text-left"
                >
                  {/* User Info */}
                  <div className="border-b border-[var(--border)] px-4 py-3 bg-[var(--surface-sunken)]">
                    <p className="text-sm font-semibold text-[var(--text-heading)]">
                      {currentUser?.fullName || "Chưa đăng nhập"}
                    </p>

                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {currentUser?.phoneNumber || currentUser?.email || "Chưa có thông tin liên hệ"}
                    </p>
                  </div>

                  {/* Profile */}
                  <Link
                    to="/profile"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-[var(--text-body)] transition hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)]"
                  >
                    <User size={17} className="text-[var(--text-muted)]" />
                    <span>Hồ sơ cá nhân</span>
                  </Link>

                  {/* Settings */}
                  <Link
                    to="/settings"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-[var(--text-body)] transition hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)]"
                  >
                    <Settings size={17} className="text-[var(--text-muted)]" />
                    <span>Cài đặt</span>
                  </Link>

                  {/* Notifications -> Alerts */}
                  <Link
                    to="/alerts"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-[var(--text-body)] transition hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)]"
                  >
                    <Bell size={17} className="text-[var(--text-muted)]" />
                    <span>Cảnh báo hệ thống</span>
                  </Link>

                  {/* Notification Delivery History */}
                  <Link
                    to="/notifications"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-[var(--text-body)] transition hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)]"
                  >
                    <Send size={17} className="text-[var(--text-muted)]" />
                    <span>Lịch sử gửi thông báo</span>
                  </Link>

                  {/* Divider */}
                  <div className="border-t border-[var(--border)]" />

                  {/* Logout */}
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-4 py-3 text-sm text-[var(--critical)] transition hover:bg-[var(--critical-bg)] cursor-pointer"
                    disabled={isLoggingOut}
                    onClick={async () => {
                      setIsProfileOpen(false);
                      setIsLoggingOut(true);
                      try {
                        await logout();
                        navigate("/login");
                      } catch (error) {
                        console.error("Đăng xuất thất bại:", error);
                      } finally {
                        setIsLoggingOut(false);
                      }
                    }}
                  >
                    <LogOut size={17} />
                    <span>{isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* ================= MOBILE MENU BUTTON & DROPDOWN ================= */}
          <div ref={mobileNavRef} className="relative lg:hidden">
            <button
              ref={mobileButtonRef}
              type="button"
              aria-expanded={isOpen}
              onClick={() => {
                setIsOpen((prev) => !prev);
                setIsProfileOpen(false);
                setIsNotificationsOpen(false);
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-sunken)] text-[var(--text-body)] transition hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)] cursor-pointer ${
                isOpen ? "border-[var(--brand)] text-[var(--brand-on-subtle)] bg-[var(--brand-subtle)]" : ""
              }`}
              aria-label="Menu"
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            {/* Mobile Dropdown Menu */}
            {isOpen && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-[var(--bg-overlay)] lg:hidden"
                  onClick={() => setIsOpen(false)}
                  aria-hidden="true"
                />

                <div
                  className="absolute right-0 top-full z-50 mt-2 w-64 max-h-[calc(100vh-100px)] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-xl text-left"
                >
                  <MobileNavigation onClose={() => setIsOpen(false)} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {latestToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 sm:top-20 right-4 z-[60] max-w-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 shadow-2xl flex items-start gap-3 animate-fadeIn"
        >
          <AlertTriangle
            size={18}
            className={`mt-0.5 shrink-0 ${
              latestToast.level === "CRITICAL" ? "text-[var(--critical)]" : "text-[var(--warning)]"
            }`}
          />
          <div className="min-w-0 flex-1 text-left">
            <p className="text-xs font-bold text-[var(--text-heading)]">
              Cảnh báo mới{latestToast.pondName ? ` · ${latestToast.pondName}` : ""}
            </p>
            <p className="text-xs text-[var(--text-body)] mt-0.5 line-clamp-2">
              {latestToast.title}
            </p>
            <Link
              to="/alerts"
              onClick={dismissToast}
              className="inline-block mt-1.5 text-[11px] font-semibold text-[var(--brand-on-subtle)] hover:underline"
            >
              Mở trang Cảnh báo →
            </Link>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Đóng thông báo"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--panel-highlight)] cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </header>
  );
};

export default memo(Header, () => true);
