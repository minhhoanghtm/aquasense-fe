import { api } from "./api";

export type NotificationChannel = "FCM" | "SMS" | "EMAIL";
export type AlertLevel = "WARNING" | "CRITICAL";

export interface NotificationPreference {
  preferenceId: string;
  userId: string;
  severity: AlertLevel;
  channel: NotificationChannel;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdatePreferenceItem {
  severity: AlertLevel;
  channel: NotificationChannel;
  enabled: boolean;
}

export type DeliveryStatus =
  | "PENDING"
  | "PROCESSING"
  | "PROVIDER_ACCEPTED"
  | "SENT"
  | "FAILED"
  | "SKIPPED";

export interface NotificationDeliveryItem {
  deliveryId: string;
  alertId: string;
  userId: string;
  channel: NotificationChannel;
  status: DeliveryStatus;
  recipient: string | null;
  attemptCount: number;
  lastAttemptAt: string | null;
  sentAt: string | null;
  failureCode: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface NotificationHistoryQuery {
  page?: number;
  limit?: number;
  channel?: NotificationChannel;
  status?: DeliveryStatus;
}

export interface NotificationHistoryResponse {
  data: NotificationDeliveryItem[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Lấy cấu hình nhận thông báo cảnh báo của người dùng hiện tại
 * GET /notifications/preferences
 */
export const getMyPreferences = async (): Promise<NotificationPreference[]> => {
  const res = await api<NotificationPreference[] | { data: NotificationPreference[] }>("/notifications/preferences");
  if (Array.isArray(res)) return res;
  if (res && Array.isArray((res as any).data)) return (res as any).data;
  return [];
};

/**
 * Cập nhật cấu hình nhận thông báo (bật/tắt SMS, Email, FCM theo mức độ)
 * PATCH /notifications/preferences
 */
export const updateMyPreferences = async (
  preferences: UpdatePreferenceItem[]
): Promise<NotificationPreference[]> => {
  const res = await api<NotificationPreference[] | { data: NotificationPreference[] }>("/notifications/preferences", {
    method: "PATCH",
    body: JSON.stringify({ preferences }),
  });
  if (Array.isArray(res)) return res;
  if (res && Array.isArray((res as any).data)) return (res as any).data;
  return [];
};

/**
 * Lấy lịch sử nhận thông báo cảnh báo của người dùng (phân trang, kênh, trạng thái)
 * GET /notifications
 */
export const getNotificationHistory = async (
  query?: NotificationHistoryQuery
): Promise<NotificationHistoryResponse> => {
  const params = new URLSearchParams();
  if (query?.page) params.append("page", String(query.page));
  if (query?.limit) params.append("limit", String(query.limit));
  if (query?.channel) params.append("channel", query.channel);
  if (query?.status) params.append("status", query.status);

  const qs = params.toString();
  const url = qs ? `/notifications?${qs}` : "/notifications";

  const res = await api<any>(url);
  if (res && Array.isArray(res.data)) {
    return {
      data: res.data,
      total: Number(res.total ?? res.data.length),
      page: Number(res.page ?? 1),
      limit: Number(res.limit ?? (query?.limit || 20)),
    };
  }
  if (Array.isArray(res)) {
    return {
      data: res,
      total: res.length,
      page: 1,
      limit: res.length,
    };
  }
  return {
    data: [],
    total: 0,
    page: 1,
    limit: query?.limit || 20,
  };
};
