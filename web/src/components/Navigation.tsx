import { memo, useEffect, useState, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  Waves,
  Sprout,
  Cpu,
  Activity,
  BellRing,
  Brain,
  Users,
} from "lucide-react";
import { getCurrentUser } from "../services/authApi";
import type { User as UserType } from "../types/User";
import { canAccessRoute } from "../lib/rolePermissions";

const navigation = [
  {
    label: "Tổng quan",
    link: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Quản lý trại nuôi",
    link: "/farms",
    icon: Building2,
    allowedRoles: ["ADMIN", "MANAGER"],
  },
  {
    label: "Quản lý vuông nuôi",
    link: "/monitoring",
    icon: Waves,
  },
  {
    label: "Vụ nuôi & Thu hoạch",
    link: "/crops",
    icon: Sprout,
  },
  {
    label: "Cảm biến & Thiết bị",
    link: "/devices",
    icon: Cpu,
  },
  {
    label: "Nhật ký Telemetry",
    link: "/telemetry-logs",
    icon: Activity,
  },
  {
    label: "Cảnh báo & Lịch sử",
    link: "/alerts",
    icon: BellRing,
  },
  {
    label: "Phân tích AI",
    link: "/ai-analysis",
    icon: Brain,
  },
  {
    label: "Quản lý nhân viên",
    link: "/staff",
    icon: Users,
    allowedRoles: ["ADMIN", "MANAGER"],
  },
];

export const Navigation = memo(() => {
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState<UserType | null>(getCurrentUser());

  useEffect(() => {
    const handleStorageUpdate = () => {
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener("storage", handleStorageUpdate);
    return () => {
      window.removeEventListener("storage", handleStorageUpdate);
    };
  }, []);

  const filteredNavigation = useMemo(
    () => navigation.filter((item) => canAccessRoute(currentUser?.role, item.allowedRoles)),
    [currentUser?.role]
  );

  return (
    <nav className="flex items-center gap-0.5 xl:gap-1.5 2xl:gap-2">
      {filteredNavigation.map((item) => {
        const isActive = location.pathname === item.link || 
          (item.link === "/dashboard" && location.pathname === "/");

        return (
          <Link
            key={item.link}
            to={item.link}
            className={`
              flex
              items-center
              rounded-xl
              px-2
              xl:px-2.5
              2xl:px-3
              py-1.5
              text-xs
              2xl:text-sm
              font-medium
              whitespace-nowrap
              border
              transition-colors
              duration-150
              ${isActive
                ? "bg-[var(--brand-subtle)] text-[var(--brand-on-subtle)] border-[var(--panel-border-strong)] font-semibold"
                : "border-transparent text-[var(--text-body)] hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)]"
              }
            `}
          >
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
});


export const MobileNavigation = memo(({
  onClose,
}: {
  onClose: () => void;
}) => {
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState<UserType | null>(getCurrentUser());

  useEffect(() => {
    const handleStorageUpdate = () => {
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener("storage", handleStorageUpdate);
    return () => {
      window.removeEventListener("storage", handleStorageUpdate);
    };
  }, []);

  const filteredNavigation = useMemo(
    () => navigation.filter((item) => canAccessRoute(currentUser?.role, item.allowedRoles)),
    [currentUser?.role]
  );

  return (
    <nav className="flex flex-col gap-1">
      {filteredNavigation.map((item) => {
        const Icon = item.icon;
        const isActive =
          location.pathname === item.link ||
          (item.link === "/dashboard" && location.pathname === "/");

        return (
          <Link
            key={item.link}
            to={item.link}
            onClick={onClose}
            className={`
              group
              flex
              items-center
              gap-3
              min-h-[44px]
              rounded-xl
              px-3.5
              py-2.5
              text-sm
              font-medium
              transition
              cursor-pointer
              ${
                isActive
                  ? "bg-[var(--brand-subtle)] text-[var(--brand-on-subtle)] font-semibold border border-[var(--panel-border-strong)]"
                  : "text-[var(--text-body)] hover:bg-[var(--panel-highlight)] hover:text-[var(--text-heading)] border border-transparent"
              }
            `}
          >
            <Icon
              size={18}
              className={isActive ? "text-[var(--brand)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-heading)] transition-colors"}
            />

            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
});
