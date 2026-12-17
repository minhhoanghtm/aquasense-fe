import { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Title from "../../components/Title";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import WarningSummary from "../../features/Alerts_History/components/WarningSummary";
import AlertList, { type AlertData } from "../../features/Alerts_History/components/AlertList";
import ResponseTime from "../../features/Alerts_History/components/ResponseTime";
import type { AlertLevel as AlertItemAlertLevel } from "../../components/AlertItem";
import { usePonds } from "../../hooks/usePonds";
import { useAlertsHistory } from "../../hooks/useAlertsHistory";
import { resolveAlert } from "../../services/alertsApi";
import { getCurrentUser } from "../../services/authApi";
import { formatVietnamDateTime } from "../../utils/date";
import { formatMetricNameVi, localizeMetricTextVi } from "../../utils/metricStatus";
import { useTelemetryRealtime } from "../../hooks/useTelemetryRealtime";
import { isPondRevoked } from "../../services/pondAccessControl";
import { CheckCircle2, X, Info, Send } from "lucide-react";

export default function Alerts() {
    useDocumentTitle("Cảnh báo & Lịch sử");
    const [searchParams, setSearchParams] = useSearchParams();
    const focusedAlertId = searchParams.get("alertId") || "";

    const { ponds } = usePonds();
    const pondIds = useMemo(() => ponds.map((p) => p.id || p.pondId).filter((id): id is string => Boolean(id)), [ponds]);
    const selectedPondId = ponds.length > 0 ? ponds[0].id : "";
    const { alerts, summary, loading, error, refetch } = useAlertsHistory();
    useTelemetryRealtime(pondIds.length > 0 ? pondIds : (selectedPondId || undefined));

    const currentUser = getCurrentUser();
    const roleUpper = currentUser?.role?.toUpperCase();
    const isFarmer = roleUpper === "FARMER";

    // Danh sách ID các ao nuôi mà nông dân này được phân công quản lý
    const allowedPondIds = useMemo(() => {
        const set = new Set<string>();
        ponds.forEach((p) => {
            if (p.id) set.add(p.id);
            if (p.pondId) set.add(p.pondId);
        });
        return set;
    }, [ponds]);

    // Đối với Nông dân, chỉ giữ lại các cảnh báo liên quan đến ao mà nông dân đó thuộc quyền quản lý
    const authorizedAlerts = useMemo(() => {
        const activeAlerts = alerts.filter((a) => !isPondRevoked(a.pondId));
        if (!isFarmer) return activeAlerts;
        return activeAlerts.filter((a) => {
            const pId = a.pondId || "";
            return allowedPondIds.has(pId);
        });
    }, [alerts, isFarmer, allowedPondIds]);

    // Thống kê cảnh báo theo danh sách ao thuộc quyền quản lý
    const activeSummary = useMemo(() => {
        if (!isFarmer) return summary;
        const dangerCount = authorizedAlerts.filter(
            (a) => a.alertLevel === "CRITICAL" || a.alertLevel === "DANGER" || a.level === "DANGER" || a.level === "CRITICAL"
        ).length;
        const warningCount = authorizedAlerts.filter(
            (a) => a.alertLevel === "WARNING" || a.level === "WARNING"
        ).length;
        const resolvedCount = authorizedAlerts.filter(
            (a) =>
                a.status === "RESOLVED" ||
                String(a.status).toUpperCase() === "RESOLVED" ||
                String(a.status).toUpperCase() === "ĐÃ XỬ LÝ" ||
                a.isRead
        ).length;
        return {
            danger: dangerCount,
            warning: warningCount,
            resolved: resolvedCount,
        };
    }, [isFarmer, summary, authorizedAlerts]);

    const [selectedAlertForResolve, setSelectedAlertForResolve] = useState<AlertData | null>(null);
    const [resolutionNote, setResolutionNote] = useState("");
    const [isResolving, setIsResolving] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleResolve = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedAlertForResolve?.id) return;
        try {
            setIsResolving(true);
            await resolveAlert(selectedAlertForResolve.id, resolutionNote);
            showToast(`Đã giải quyết cảnh báo: ${selectedAlertForResolve.title}`);
            setSelectedAlertForResolve(null);
            setResolutionNote("");
            refetch();
        } catch (err: any) {
            showToast(err.message || "Không thể xử lý cảnh báo.");
        } finally {
            setIsResolving(false);
        }
    };

    // Ánh xạ tên ao từ danh sách ponds
    const pondMap = useMemo(() => {
        const map = new Map<string, string>();
        ponds.forEach((p) => {
            const name = p.name || p.pondName || "";
            if (p.id) map.set(p.id, name);
            if (p.pondId) map.set(p.pondId, name);
        });
        return map;
    }, [ponds]);

    const formattedAlerts: AlertData[] = useMemo(() => {
        return authorizedAlerts.map((a) => {
            const pondId = a.pondId || "";
            const resolvedPondName =
                a.pondName || pondMap.get(pondId) || (ponds.length === 1 ? (ponds[0].name || "Ao nuôi") : "Ao nuôi");

            const formattedTime = a.createdAt
                ? formatVietnamDateTime(a.createdAt)
                : a.time || "";

            const localizedMetric = a.metricName ? formatMetricNameVi(a.metricName) : "";
            const localizedBody = localizeMetricTextVi(a.title || a.message);

            return {
                id: a.id || a.alertId || "",
                createdAt: a.createdAt,
                time: formattedTime,
                // AI-risk alerts carry a concise metricName plus a detailed message.
                // Keep both visible so the list does not lose the predicted metric.
                title: localizedMetric && localizedBody
                    ? `${localizedMetric} — ${localizedBody}`
                    : localizedBody || localizedMetric || "Cảnh báo chỉ số",
                pondId: pondId,
                pondName: resolvedPondName,
                value: a.triggeredValue ?? a.value ?? "",
                unit: a.unit || "",
                level: (a.alertLevel === "CRITICAL" || a.alertLevel === "DANGER" || a.level === "DANGER"
                    ? "DANGER"
                    : "WARNING") as AlertItemAlertLevel,
                status: (a.status === "RESOLVED" || a.status === "Đã xử lý"
                    ? "Đã xử lý"
                    : "Chưa xử lý") as any,
                metricName: localizedMetric || a.metricName,
                message: localizeMetricTextVi(a.message) || undefined,
                resolvedAt: a.resolvedAt,
                resolutionNote: a.resolutionNote,
            };
        });
    }, [authorizedAlerts, pondMap, ponds]);

    const displayedAlerts = useMemo(() => {
        if (!focusedAlertId) return formattedAlerts;
        return formattedAlerts.filter((a) => a.id === focusedAlertId);
    }, [formattedAlerts, focusedAlertId]);

    const pondOptions = useMemo(() => {
        return ponds.map((p) => ({
            id: p.id || p.pondId || "",
            name: p.name || p.pondName || "Ao nuôi",
        }));
    }, [ponds]);

    // Thời gian xử lý trung bình định dạng tiếng Việt
    const averageResolutionTime = useMemo(() => {
        const resolvedAlerts = authorizedAlerts.filter(
            (a) => (a.status === "RESOLVED" || a.status === "Đã xử lý") && a.createdAt && a.resolvedAt
        );
        if (resolvedAlerts.length === 0) return undefined;

        const totalMs = resolvedAlerts.reduce((acc, a) => {
            const start = new Date(a.createdAt).getTime();
            const end = new Date(a.resolvedAt!).getTime();
            const diff = end - start;
            return acc + (diff > 0 ? diff : 0);
        }, 0);

        const avgMs = totalMs / resolvedAlerts.length;
        const minutes = Math.round(avgMs / (1000 * 60));
        if (minutes < 1) return "< 1 phút";
        if (minutes < 60) return `${minutes} phút`;
        const hours = (minutes / 60).toFixed(1);
        return `${hours} giờ`;
    }, [authorizedAlerts]);

    return (
        <div className="w-full mx-auto px-4 sm:px-6 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4">
            <Title
                title="Cảnh báo & Lịch sử"
                description="Hệ thống giám sát chất lượng nước vuông nuôi tôm sử dụng IoT và AI"
                pond={null}
            />

            {/* Banner liên kết tới Lịch sử thông báo cá nhân */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-xs sm:text-sm">
                <div className="flex items-center gap-2.5 text-[var(--text-body)]">
                    <span className="flex h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                    <span>Trang này hiển thị <strong>cảnh báo hệ thống các chỉ số nước</strong>. Để xem <strong>lịch sử gửi thông báo qua SMS, Email, FCM Push</strong> của bạn:</span>
                </div>
                <Link
                    to="/notifications"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-[var(--brand-on-subtle)] transition-colors shadow-sm shrink-0"
                >
                    <Send size={14} />
                    <span>Lịch sử gửi SMS / Email / Push &rarr;</span>
                </Link>
            </div>

            {toastMessage && (
                <div className="rounded-xl border border-teal-500/40 bg-teal-950/60 p-3 text-sm text-teal-200 flex items-center gap-2 animate-fadeIn">
                    <CheckCircle2 size={16} />
                    <span>{toastMessage}</span>
                </div>
            )}

            {isFarmer && !loading && ponds.length === 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-[var(--warning-on-subtle)] flex items-center gap-3">
                    <Info size={18} className="text-amber-400 shrink-0" />
                    <span>
                        Tài khoản Nông dân của bạn hiện chưa được phân công quản lý vuông nuôi nào. Vui lòng liên hệ Quản lý để được phân công phụ trách vuông nuôi.
                    </span>
                </div>
            )}

            {/* Top Row: Summary (Left) + Response Time KPI (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch min-w-0">
                <div className="lg:col-span-9 min-w-0">
                    <WarningSummary
                        danger={activeSummary.danger}
                        warning={activeSummary.warning}
                        resolved={activeSummary.resolved}
                        className="h-full justify-between"
                    />
                </div>
                <div className="lg:col-span-3 min-w-0">
                    <ResponseTime time={averageResolutionTime} className="h-full" />
                </div>
            </div>

            {loading && <div className="text-sm text-[var(--text-muted)]">Đang tải cảnh báo...</div>}
            {error && (
                <div className="rounded-xl border border-rose-500/40 bg-[var(--danger-subtle)] p-3 text-sm text-[var(--danger-on-subtle)]">
                    Không thể tải cảnh báo: {error}
                </div>
            )}

            {/* Full-Width Alert List */}
            <div className="w-full min-w-0 flex flex-col gap-3">
                {focusedAlertId && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-cyan-500/40 bg-cyan-500/10 text-xs text-[var(--brand-on-subtle)]">
                        <span>Đang hiển thị đúng cảnh báo được chọn từ thông báo.</span>
                        <button
                            type="button"
                            onClick={() => setSearchParams({})}
                            className="px-3 py-1 rounded-xl border border-cyan-500/40 bg-[var(--surface)] hover:bg-cyan-500/20 font-semibold transition cursor-pointer"
                        >
                            Hiển thị tất cả cảnh báo
                        </button>
                    </div>
                )}
                <AlertList
                    alerts={displayedAlerts}
                    ponds={pondOptions}
                    onExportSuccess={showToast}
                    onAlertClick={(alert) => {
                        if (alert.status !== "Đã xử lý" && alert.status !== "RESOLVED") {
                            setSelectedAlertForResolve(alert);
                            setResolutionNote("");
                        }
                    }}
                />
            </div>

            {/* Modal Giải quyết cảnh báo */}
            {selectedAlertForResolve && (
                <div className="fixed inset-x-0 bottom-0 top-14 sm:top-16 z-50 flex items-center justify-center p-4 bg-[var(--bg-overlay)] animate-fadeIn">
                    <div className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-[var(--panel-border-strong)] bg-[var(--surface)] p-6 shadow-2xl text-left">
                        <div className="flex items-center justify-between pb-3 border-b border-[var(--divider)]">
                            <h3 className="text-base font-bold text-[var(--text-heading)]">Xác nhận xử lý cảnh báo</h3>
                            <button
                                type="button"
                                onClick={() => setSelectedAlertForResolve(null)}
                                className="text-[var(--text-muted)] hover:text-white cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-4 flex flex-col gap-2 text-sm text-[var(--text-body)]">
                            <div>
                                <span className="text-[var(--text-muted)]">Cảnh báo: </span>
                                <span className="font-semibold text-rose-400">{selectedAlertForResolve.title}</span>
                            </div>
                            {selectedAlertForResolve.pondName && (
                                <div>
                                    <span className="text-[var(--text-muted)]">Ao nuôi: </span>
                                    <span>{selectedAlertForResolve.pondName}</span>
                                </div>
                            )}
                            <div>
                                <span className="text-[var(--text-muted)]">Thời gian ghi nhận: </span>
                                <span>{selectedAlertForResolve.time}</span>
                            </div>
                        </div>

                        <form onSubmit={handleResolve} className="mt-4 flex flex-col gap-3">
                            <div>
                                <label className="text-xs font-medium text-[var(--text-muted)]">Ghi chú khắc phục (tùy chọn):</label>
                                <textarea
                                    value={resolutionNote}
                                    onChange={(e) => setResolutionNote(e.target.value)}
                                    placeholder="VD: Đã bật quạt nước tăng DO và bón vôi ổn định pH..."
                                    rows={3}
                                    className="w-full mt-1 px-3 py-2 text-xs rounded-xl bg-[var(--surface-sunken)] border border-[var(--panel-border)] text-white focus:outline-none focus:border-teal-400"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedAlertForResolve(null)}
                                    className="px-3.5 py-2 text-xs rounded-xl border border-[var(--panel-border)] text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] cursor-pointer"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isResolving}
                                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-teal-500 text-black hover:bg-teal-400 disabled:opacity-50 cursor-pointer"
                                >
                                    {isResolving ? "Đang lưu..." : "Xác nhận đã xử lý"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
