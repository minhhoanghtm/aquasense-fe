import { memo } from "react";
import type { Pond } from "../types/Pond";
import { Droplet, Building2, Calendar } from "lucide-react";
import { formatVietnamDateTime } from "../utils/date";
import type { Devices } from "../types/Devices";
import { getPondConnectionStatus } from "../utils/deviceConnection";

interface TitleProps {
  title: string,
  description: string,
  pond: Pond | null;
  // dropdown?: React.ReactNode;
  className?: string;
  device?: Devices | null;
  devices?: Devices[];
}

const Title = memo(({
  title,
  description,
  pond,
  // dropdown,
  className = "",
  device,
  devices
}: TitleProps) => {
  const updatedAt = pond?.updatedAt ?? pond?.createdAt;
  // Prefer the full pond device list. `device` remains for pages that have not
  // loaded the list yet, and is never used as a browser/WebSocket proxy.
  const connection = getPondConnectionStatus(devices ?? (device ? [device] : []));

  return (
    <div className={`flex flex-col w-full min-h-[58px] ${className}`}>
      {/* Top Row: Title*/}
      <div className="flex items-center justify-between w-full">
        <h1 className="m-0 text-left text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-heading)]">
          {title}
        </h1>
      </div>

      {/* Bottom Row: Info Details */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-y-1.5 gap-x-4 text-xs text-[var(--text-muted)]">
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

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${connection.dotClass} opacity-75`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${connection.dotClass}`}></span>
              </span>
              <span className={`${connection.colorClass} font-medium`}>
                {connection.label}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
});

export default Title;
