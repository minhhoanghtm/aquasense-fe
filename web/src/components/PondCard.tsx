import backgroundImage from "../assets/background.png";
import type { Alerts } from "../types/Alerts";
import type { PondWithDevices } from "../types/Pond";
import { getTimeAgo, formatVietnamDateTime } from "../utils/date";
import { getLatestDeviceConnectionTime, getPondConnectionStatus } from "../utils/deviceConnection";

interface PondCardProps {
    pond: PondWithDevices;
    alerts: Alerts[];
    selected?: boolean;
    onClick?: () => void;
}

const PondCard = ({ pond, alerts, selected = false, onClick }: PondCardProps) => {
    const title = pond.name;
    const lastUpdated = pond.updatedAt || pond.createdAt || new Date().toISOString();
    const devices = Array.isArray(pond.devices) ? pond.devices : [];
    const connection = getPondConnectionStatus(devices);
    const connectionLabel = devices.length === 0 ? "Chưa gắn thiết bị" : connection.label;
    const latestDeviceMs = getLatestDeviceConnectionTime(devices);
    const lastConnectedAt = latestDeviceMs > 0 ? new Date(latestDeviceMs).toISOString() : lastUpdated;

    // Determine status badge based on alerts
    let statusText = "Bình thường";
    let badgeClass = "bg-[var(--success-subtle)] text-[var(--success-on-subtle)] border-[var(--success-on-subtle)]/25";
    let dotClass = "bg-[var(--success)]";

    if (alerts.length > 0) {
        const hasDanger = alerts.some(a => a.alertLevel === "DANGER" || a.alertLevel === "CRITICAL" || a.level === "DANGER" || a.level === "CRITICAL");
        if (hasDanger) {
            statusText = "Nguy hiểm";
            badgeClass = "bg-[var(--danger-subtle)] text-[var(--danger-on-subtle)] border-[var(--danger-on-subtle)]/30";
            dotClass = "bg-[var(--critical)]";
        } else {
            statusText = "Cảnh báo";
            badgeClass = "bg-[var(--warning-subtle)] text-[var(--warning-on-subtle)] border-[var(--warning-on-subtle)]/30";
            dotClass = "bg-[var(--warning)]";
        }
    }

    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            className={`group w-full h-full flex flex-col justify-between cursor-pointer overflow-hidden dashboard-card transition-all duration-150 hover:-translate-y-0.5 text-left ${selected ? "ring-2 ring-[var(--brand)] border-[var(--brand)]" : ""}`}
        >
            {/* Image */}
            <div className="relative h-32 overflow-hidden shrink-0">
                <img
                    src={backgroundImage}
                    alt={title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Overlay */}
                <div className="absolute inset-0 bg-black/25" />

                {/* Status Badge */}
                <div
                    className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border shadow-xs ${badgeClass}`}
                >
                    <span className={`h-1.5 w-1.5 rounded-full ${dotClass} animate-pulse`} />
                    <span>{statusText}</span>
                </div>

                {selected && (
                    <span className="absolute left-3 top-3 rounded-full bg-[var(--brand)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-fg)] shadow-xs">
                        Đang theo dõi
                    </span>
                )}
            </div>

            {/* Content */}
            <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 gap-1.5">
                {/* Pond name & location */}
                <h4 className="font-semibold text-(--text-heading) text-sm group-hover:text-(--accent) transition-colors line-clamp-2 min-h-[40px] leading-snug">
                    {pond.location ? `${title} - ${pond.location}` : title}
                </h4>

                {/* Connection status */}
                <div className="flex items-center gap-1.5 text-[11px]">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${connection.dotClass} ${connection.status === "ONLINE" ? "animate-pulse" : ""}`} />
                    <span className={`font-semibold ${connection.colorClass}`}>
                        {connectionLabel}
                    </span>
                </div>

                {/* Subtext */}
                <p
                    className="text-xs text-(--text-muted) flex items-center gap-1.5 mt-auto pt-0.5"
                    title={`${connection.status === "ONLINE" ? "Cập nhật lần cuối" : "Kết nối gần nhất"}: ${formatVietnamDateTime(lastConnectedAt)}`}
                >
                    <span>
                        {connection.status === "ONLINE" || latestDeviceMs === 0
                            ? `Cập nhật ${getTimeAgo(lastUpdated)}`
                            : `Kết nối gần nhất: ${getTimeAgo(lastConnectedAt)}`}
                    </span>
                </p>
            </div>
        </button>
    );
};

export default PondCard;