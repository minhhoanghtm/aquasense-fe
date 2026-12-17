import { lazy, type ComponentType } from "react";

const Dashboard = lazy(() => import("../pages/Dashboard"));
const Monitoring = lazy(() => import("../pages/Monitoring"));
const Alerts = lazy(() => import("../pages/Alerts_History"));
const Devices = lazy(() => import("../pages/Sensors_Devices"));
const AIAnalysis = lazy(() => import("../pages/AI_Analysis"));
const StaffManagement = lazy(() => import("../pages/Staff_Management"));
const FarmManagement = lazy(() => import("../pages/Farm_Management"));
const CropsManagement = lazy(() => import("../pages/Crops_Management"));
const NotificationHistory = lazy(() => import("../pages/Notification_History"));
const TelemetryLogs = lazy(() => import("../pages/Telemetry_Logs"));
const Login = lazy(() => import("../pages/Login"));
const ForgotPassword = lazy(() => import("../pages/ForgotPassword"));
const ProfileLayout = lazy(() => import("../pages/Profile/ProfileLayout"));
const PersonalInfoPage = lazy(() => import("../pages/Profile/PersonalInfoPage"));
const SecurityPage = lazy(() => import("../pages/Profile/SecurityPage"));
const ManagedPondsPage = lazy(() => import("../pages/Profile/ManagedPondsPage"));
const PreferencesPage = lazy(() => import("../pages/Profile/PreferencesPage"));

export interface RouteConfig {
  path?: string;
  index?: boolean;
  element: ComponentType<any>;
  children?: RouteConfig[];
  allowedRoles?: string[];
}

export const routes: RouteConfig[] = [
  {
    path: "/login",
    element: Login,
  },
  {
    path: "/forgot-password",
    element: ForgotPassword,
  },
  {
    path: "/profile",
    element: ProfileLayout,
    children: [
      {
        index: true,
        element: PersonalInfoPage,
      },
      {
        path: "personal",
        element: PersonalInfoPage,
      },
      {
        path: "security",
        element: SecurityPage,
      },
      {
        path: "ponds",
        element: ManagedPondsPage,
      },
      {
        path: "preferences",
        element: PreferencesPage,
      },
      {
        path: "settings",
        element: PreferencesPage,
      },
    ],
  },
  {
    path: "/settings",
    element: ProfileLayout,
    children: [
      {
        index: true,
        element: PreferencesPage,
      },
    ],
  },
  {
    path: "/dashboard",
    element: Dashboard,
  },
  {
    path: "/farms",
    element: FarmManagement,
    allowedRoles: ["ADMIN", "MANAGER"],
  },
  {
    path: "/monitoring",
    element: Monitoring,
  },
  {
    path: "/alerts",
    element: Alerts,
  },
  {
    path: "/devices",
    element: Devices,
  },
  {
    path: "/telemetry-logs",
    element: TelemetryLogs,
  },
  {
    path: "/ai-analysis",
    element: AIAnalysis,
  },
  {
    path: "/crops",
    element: CropsManagement,
  },
  {
    path: "/notifications",
    element: NotificationHistory,
  },
  {
    path: "/staff",
    element: StaffManagement,
    allowedRoles: ["ADMIN", "MANAGER"],
  },
];