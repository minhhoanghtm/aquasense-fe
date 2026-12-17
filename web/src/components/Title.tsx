import { memo } from "react";
import type { Pond } from "../types/Pond";
import { Droplet, Building2, Calendar } from "lucide-react";
import { formatVietnamDateTime } from "../utils/date";
import type { Devices } from "../types/Devices";
import { getLatestDeviceConnectionTime, getPondConnectionStatus } from "../utils/deviceConnection";

interface TitleProps {
  title: string,
  description: string,
  pond: Pond | null;
  // dropdown?: React.ReactNode;
  className?: string;
  device?: Devices | null;
  devices?: Devices[];
  actions?: React.ReactNode;
}

const Title = memo(({
  title,
  description,
  pond,
  // dropdown,
  className = "",
  device,
  devices,
  actions
}: TitleProps) => {
  const pondDevices = devices ?? (device ? [device] : []);
  const latestDeviceMs = getLatestDeviceConnectionTime(pondDevices);
  const pondUpdatedMs = pond?.updatedAt || pond?.createdAt ? new Date(pond.updatedAt ?? pond.createdAt ?? "").getTime() : 0;
  const updatedAt =
    latestDeviceMs > pondUpdatedMs
      ? new Date(latestDeviceMs).toISOString()
      : (pond?.updatedAt ?? pond?.createdAt);
  // Prefer the full pond device list. `device` remains for pages that have not
  // loaded the list yet, and is never used as a browser/WebSocket proxy.
  const connection = getPondConnectionStatus(pondDevices);
  const connectionLabel = pondDevices.length === 0 ? "Chưa gắn thiết bị" : connection.label;
  const badgeToneClass =
    connection.status === "ONLINE"
      ? "bg-emerald-500/10 border-emerald-500/30"
      : connection.status === "OFFLINE"
        ? "bg-rose-500/10 border-rose-500/30"
        : connection.status === "MAINTENANCE"
          ? "bg-amber-500/10 border-amber-500/30"
          : "bg-[var(--panel-bg-dark)] border-[var(--panel-border)]";

  return (
    <div className={`flex flex-col w-full min-h-[58px] ${className}`}>
      {/* Top Row: Title & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 w-full">
        <h1 className="m-0 text-left text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-heading)]">
          {title}
        </h1>
        {actions ? (
          <div className="flex items-center gap-2 shrink-0">
            {actions}
          </div>
        ) : null}
      </div>

      {/* Bottom Row: Info Details */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-y-1.5 gap-x-4 w-full text-xs text-[var(--text-muted)]">
        <span>
          {description}
        </span>

        {pond ? (
          <div className="flex flex-wrap items-center gap-x-4 md:ml-auto md:justify-end text-[var(--text-body)] text-xs">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Droplet size={13} className="text-[var(--accent)]" />
              <span>{pond.name}</span>
            </div>

            <div className="flex items-center gap-1.5 whitespace-nowrap" title="Trang trại">
              <Building2 size={13} className="text-[var(--accent)]" />
              <span>{pond.farm?.farmName || pond.farm?.name || pond.farmName || (pond.farmId ? "Đã thuộc trại" : "Chưa thuộc trại")}</span>
            </div>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Calendar size={13} className="text-[var(--accent)]" />
              <span>
                {updatedAt ? formatVietnamDateTime(updatedAt) : "-"}
              </span>
            </div>

            <div className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 ${badgeToneClass}`}>
              <span className="relative flex h-2 w-2">
                {connection.status === "ONLINE" && (
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${connection.dotClass} opacity-75`}></span>
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${connection.dotClass}`}></span>
              </span>
              <span className={`${connection.colorClass} font-semibold`}>
                {connectionLabel}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
});

export default Title;
