import { useState, useEffect, useCallback, useMemo } from "react";
import Title from "../../components/Title";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { Pagination } from "../../components/Pagination";
import {
  getNotificationHistory,
  type NotificationDeliveryItem,
  type NotificationChannel,
  type DeliveryStatus,
} from "../../services/notificationApi";
import { formatVietnamDateTime } from "../../utils/date";
import {
  MessageSquare,
  Mail,
  BellRing,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Filter,
  Info,
} from "lucide-react";

export default function NotificationHistoryPage() {
  useDocumentTitle("Lịch sử thông báo cá nhân");

  const [history, setHistory] = useState<NotificationDeliveryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [channelFilter, setChannelFilter] = useState<NotificationChannel | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | "ALL">("ALL");

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getNotificationHistory({
        page,
        limit: pageSize,
        channel: channelFilter === "ALL" ? undefined : channelFilter,
        status: statusFilter === "ALL" ? undefined : statusFilter,
      });
      setHistory(res.data);
      setTotal(res.total);
      setTotalPages(Math.max(1, Math.ceil(res.total / pageSize)));
    } catch (err: any) {
      console.error("Lỗi khi tải lịch sử thông báo:", err);
      setError(err.message || "Không thể tải lịch sử thông báo từ máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, channelFilter, statusFilter]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Statistics
  const stats = useMemo(() => {
    const successCount = history.filter(
      (h) => h.status === "PROVIDER_ACCEPTED" || h.status === "SENT"
    ).length;
    const failedCount = history.filter((h) => h.status === "FAILED").length;
    const pendingCount = history.filter(
      (h) => h.status === "PENDING" || h.status === "PROCESSING"
    ).length;
    return {
      totalInView: history.length,
      successCount,
      failedCount,
      pendingCount,
    };
  }, [history]);

  const getChannelBadge = (ch: NotificationChannel) => {
    switch (ch) {
      case "SMS":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500/15 border border-amber-500/30 text-[var(--warning-on-subtle)]">
            <MessageSquare size={13} />
            <span>Tin nhắn SMS</span>
          </span>
        );
      case "EMAIL":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-cyan-500/15 border border-cyan-500/30 text-[var(--brand-on-subtle)]">
            <Mail size={13} />
            <span>Thư điện tử (Email)</span>
          </span>
        );
      case "FCM":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-teal-500/15 border border-teal-500/30 text-teal-300">
            <BellRing size={13} />
            <span>Thông báo đẩy (FCM)</span>
          </span>
        );
    }
  };

  const getStatusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case "PROVIDER_ACCEPTED":
      case "SENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--success-subtle)] border border-emerald-500/40 text-[var(--success-on-subtle)]">
            <CheckCircle2 size={12} />
            <span>Gửi thành công</span>
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--danger-subtle)] border border-rose-500/40 text-[var(--danger-on-subtle)]">
            <XCircle size={12} />
            <span>Gửi thất bại</span>
          </span>
        );
      case "PENDING":
      case "PROCESSING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--warning-subtle)] border border-amber-500/40 text-[var(--warning-on-subtle)]">
            <Clock size={12} />
            <span>Đang chuyển phát</span>
          </span>
        );
      case "SKIPPED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--surface-sunken)] border border-slate-700 text-slate-400">
            <Info size={12} />
            <span>Bỏ qua (Tắt kênh)</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--surface-sunken)] text-[var(--text-body)]">
            <span>{status}</span>
          </span>
        );
    }
  };

  return (
    <div className="w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-6 text-left relative animate-fadeIn pb-12">
      {/* Header */}
      <Title
        title="Lịch sử thông báo cá nhân"
        description="Theo dõi toàn bộ lịch sử gửi và nhận thông báo cảnh báo qua tin nhắn SMS, Email và Push Notification của bạn"
        pond={null}
      />

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-[var(--brand-on-subtle)]">
            <Send size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Tổng thông báo gửi</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">{total}</div>
          </div>
        </div>

        {/* Success */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Đã chuyển thành công</div>
            <div className="text-xl font-bold font-mono text-[var(--success-on-subtle)] mt-0.5">{stats.successCount}</div>
          </div>
        </div>

        {/* Failed */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
            <XCircle size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Gửi thất bại / Lỗi</div>
            <div className="text-xl font-bold font-mono text-[var(--danger-on-subtle)] mt-0.5">{stats.failedCount}</div>
          </div>
        </div>

        {/* Pending */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <Clock size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Đang xử lý / Bỏ qua</div>
            <div className="text-xl font-bold font-mono text-[var(--warning-on-subtle)] mt-0.5">{stats.pendingCount}</div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] font-semibold uppercase tracking-wider">
            <Filter size={13} className="text-teal-400" />
            <span>Lọc kênh:</span>
          </div>
          <div className="flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] p-0.5 text-xs">
            {(["ALL", "SMS", "EMAIL", "FCM"] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => {
                  setChannelFilter(ch);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  channelFilter === ch
                    ? "bg-teal-500/20 text-teal-300 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {ch === "ALL" ? "Tất cả kênh" : ch}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] font-semibold uppercase tracking-wider ml-0 sm:ml-2">
            <span>Trạng thái:</span>
          </div>
          <div className="flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] p-0.5 text-xs">
            {(
              [
                { label: "Tất cả", value: "ALL" },
                { label: "Thành công", value: "PROVIDER_ACCEPTED" },
                { label: "Thất bại", value: "FAILED" },
              ] as const
            ).map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => {
                  setStatusFilter(st.value as any);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  statusFilter === st.value
                    ? "bg-teal-500/20 text-teal-300 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchHistory()}
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-[var(--brand-on-subtle)] border border-cyan-500/30 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Làm mới danh sách</span>
        </button>
      </div>

      {/* Main Table */}
      <div className="w-full rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] overflow-hidden shadow-lg">
        {loading ? (
          <div className="py-20 text-center text-xs text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
            <RefreshCw size={24} className="animate-spin text-teal-400" />
            <span>Đang tải lịch sử thông báo...</span>
          </div>
        ) : error ? (
          <div className="py-14 text-center text-xs text-rose-400">
            Lỗi khi tải lịch sử thông báo: {error}
          </div>
        ) : history.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--text-muted)]">
            Không có bản ghi thông báo nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--divider)] bg-[var(--panel-bg-dark)]/80 text-[var(--text-muted)] uppercase text-[11px] tracking-wider font-semibold">
                  <th className="py-3.5 px-3 text-center w-12">STT</th>
                  <th className="py-3.5 px-4">Kênh thông báo</th>
                  <th className="py-3.5 px-4">Đích đến / Người nhận</th>
                  <th className="py-3.5 px-4">Thời gian gửi</th>
                  <th className="py-3.5 px-4">Trạng thái phát</th>
                  <th className="py-3.5 px-4 text-center">Số lần thử</th>
                  <th className="py-3.5 px-4">Ghi chú / Mã lỗi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider)]">
                {history.map((item, index) => (
                  <tr key={item.deliveryId} className="hover:bg-white/[0.02] transition-colors">
                    {/* STT */}
                    <td className="py-4 px-3 text-center font-medium text-slate-400">
                      {(page - 1) * pageSize + index + 1}
                    </td>

                    {/* Kênh */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      {getChannelBadge(item.channel)}
                    </td>

                    {/* Đích đến */}
                    <td className="py-4 px-4 font-mono text-white text-xs whitespace-nowrap">
                      {item.recipient ? (
                        item.channel === "FCM" && item.recipient.length > 25 ? (
                          <span title={item.recipient}>
                            {item.recipient.slice(0, 15)}...{item.recipient.slice(-10)}
                          </span>
                        ) : (
                          item.recipient
                        )
                      ) : (
                        <span className="text-slate-500 italic">Thiết bị đã đăng ký</span>
                      )}
                    </td>

                    {/* Thời gian */}
                    <td className="py-4 px-4 font-mono text-[var(--text-body)] text-xs whitespace-nowrap">
                      {formatVietnamDateTime(item.sentAt || item.createdAt)}
                    </td>

                    {/* Trạng thái */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      {getStatusBadge(item.status)}
                    </td>

                    {/* Attempt count */}
                    <td className="py-4 px-4 text-center font-mono text-xs text-[var(--text-body)]">
                      {item.attemptCount || 1}
                    </td>

                    {/* Failure details / notes */}
                    <td className="py-4 px-4 text-xs text-[var(--text-body)] max-w-xs">
                      {item.failureReason ? (
                        <span className="text-rose-400 font-mono" title={item.failureReason}>
                          {item.failureCode ? `[${item.failureCode}] ` : ""}
                          {item.failureReason}
                        </span>
                      ) : item.status === "PROVIDER_ACCEPTED" ? (
                        <span className="text-emerald-400/80">Nhà mạng đã tiếp nhận xử lý</span>
                      ) : item.status === "SENT" ? (
                        <span className="text-emerald-400/80">Đã gửi tới thiết bị</span>
                      ) : (
                        <span className="text-slate-500 italic">--</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="p-4 border-t border-[var(--divider)]">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={total}
            onPageChange={setPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
            pageSizeOptions={[10, 15, 30, 50]}
            itemLabel="thông báo"
          />
        </div>
      </div>
    </div>
  );
}
