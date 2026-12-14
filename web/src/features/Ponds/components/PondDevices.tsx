import { memo } from "react";
import { Radio, Wind, Activity, Cpu, AlertTriangle } from "lucide-react";
import DeviceItem from "../../../components/DeviceItem";
import type { Devices } from "../../../types/Devices";

export type PondDevice = {
  id: string;
  name: string;
  subtitle: string;
  icon: "gateway" | "oxygen" | "ultrasonic";
};

const deviceIcons = {
  gateway: <Radio className="w-5 h-5" />,
  oxygen: <Wind className="w-5 h-5" />,
  ultrasonic: <Activity className="w-5 h-5" />,
};

interface PondDevicesProps {
  devices?: Devices[];
  onReportFault?: (device: Devices) => void;
}

const PondDevices = memo(({ devices = [], onReportFault }: PondDevicesProps) => {
  const displayDevices =
    devices.length > 0
      ? devices.map((d) => {
          const devName = d.name || d.deviceName || d.serialNumber || d.macAddress || "Thiết bị";
          const nameLower = devName.toLowerCase();
          const iconType: "gateway" | "oxygen" | "ultrasonic" =
            nameLower.includes("do") || nameLower.includes("oxygen") || nameLower.includes("oxy")
              ? "oxygen"
              : nameLower.includes("ultra") || nameLower.includes("siêu âm") || nameLower.includes("mực")
              ? "ultrasonic"
              : "gateway";

          return {
            raw: d,
            id: d.deviceId || d.id,
            name: devName,
            status: (d.status || "").toUpperCase(),
            subtitle: `${d.sensors?.length ?? 0} cảm biến${d.connection_type ? ` · ${d.connection_type}` : ""}`,
            icon: iconType,
          };
        })
      : [];

  return (
    <div className="w-full rounded-2xl border border-(--panel-border) bg-(--panel-bg) p-5 shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base text-left md:text-lg font-bold text-(--text-heading)">
          Thiết bị gắn cho vuông
        </h2>
        <Cpu className="h-6 w-6 text-(--accent)" />
      </div>

      {/* Devices List */}
      <div className="divide-y divide-(--divider)">
        {displayDevices.length > 0 ? displayDevices.map((device) => {
          const isMaintenance = device.status === "MAINTENANCE";
          return (
            <div key={device.id} className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <DeviceItem
                  icon={deviceIcons[device.icon]}
                  title={device.name}
                  subtitle={device.subtitle}
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isMaintenance && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--warning-bg)] text-[var(--warning)] border border-amber-400/30">
                    Đang bảo trì
                  </span>
                )}
                {onReportFault && !isMaintenance && (
                  <button
                    type="button"
                    onClick={() => onReportFault(device.raw)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-[var(--danger-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--danger-on-subtle)] hover:opacity-90 transition cursor-pointer"
                  >
                    <AlertTriangle size={13} />
                    <span>Báo hỏng</span>
                  </button>
                )}
              </div>
            </div>
          );
        }) : <p className="py-3 text-sm text-(--text-muted)">Chưa có thiết bị được gắn cho ao này.</p>}
      </div>
    </div>
  );
});
PondDevices.displayName = "PondDevices";

export default PondDevices;


