import { memo } from "react";
import PondListItem from "../../../components/PondListItem";
import Pagination from "../../../components/Pagination";
import { Plus } from "lucide-react";
import type { Pond as PondType, PondWithDevices } from "../../../types/Pond";
import type { User } from "../../../types/User";
import { getPondAssignedFarmers } from "../../../utils/assignmentUtils";
import { getPondConnectionStatus } from "../../../utils/deviceConnection";
import { getPondDevicesFrom } from "../../../utils/pondPriority";

interface PondListProps {
    ponds?: PondType[];
    infoPond?: PondWithDevices[];
    selectedId?: string;
    loading?: boolean;
    onSelect?: (id: string) => void;
    onAddNew?: () => void;
    pagination?: {
        page: number;
        totalPages: number;
        total: number;
        limit?: number;
    };
    onPageChange?: (page: number) => void;
    showAssignmentInfo?: boolean;
    staffList?: User[];
    onAssignFarmer?: (pond: PondType) => void;
}

const PondList = memo(function PondList({
    ponds = [],
    infoPond = [],
    selectedId = "",
    loading = false,
    onSelect,
    onAddNew,
    pagination,
    onPageChange,
    showAssignmentInfo = false,
    staffList = [],
    onAssignFarmer,
}: PondListProps) {
    const totalArea = ponds.reduce((sum, p) => sum + (p.area || 0), 0);

    const formattedPonds = ponds
        .filter((p) => p.id || p.pondId)
        .map((p) => {
            const pondDevices = getPondDevicesFrom(p, infoPond);
            const connection = getPondConnectionStatus(pondDevices);
            return {
                raw: p,
                id: p.id || p.pondId || "",
                name: p.name || p.pondName || "",
                area: p.area ?? (p.areaM2 !== undefined ? p.areaM2 / 10000 : 0),
                density: p.density || "Chưa cập nhật",
                status: (p.status === "ACTIVE" || p.status === "HARVESTED"
                    ? p.status
                    : "EMPTY") as "ACTIVE" | "HARVESTED" | "EMPTY",
                connectionLabel: pondDevices.length === 0 ? "Chưa gắn thiết bị" : connection.label,
                connectionDotClass: connection.dotClass,
                connectionColorClass: connection.colorClass,
                isOnline: connection.status === "ONLINE",
                assignedFarmers: showAssignmentInfo
                    ? getPondAssignedFarmers(p, staffList)
                    : [],
            };
        });

    return (
        <div className="w-full h-full rounded-3xl border border-(--panel-border) bg-(--panel-bg) p-5 sm:p-6 shadow-lg text-left flex flex-col justify-between">
            {/* Header + List */}
            <div className="flex-1 min-h-0 flex flex-col">
                <div className="shrink-0 flex flex-col items-start justify-between mb-4 gap-1">
                    <div className="flex items-center justify-between w-full">
                        <h2 className="text-lg sm:text-xl font-bold text-(--text-heading)">
                            Danh sách vuông nuôi
                        </h2>

                        {onAddNew && (
                            <button
                                type="button"
                                onClick={onAddNew}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2dd4c3] to-[#159d96] text-[#041920] text-xs font-bold hover:brightness-110 shadow-md shadow-[#2dd4c3]/15 transition cursor-pointer"
                            >
                                <Plus size={14} />
                                <span>Thêm vuông</span>
                            </button>
                        )}
                    </div>

                    <p className="text-xs text-(--text-muted) font-light">
                        {pagination
                            ? `Tổng cộng ${pagination.total} vuông · Trang này: ${ponds.length} vuông`
                            : `Trang này: ${ponds.length} vuông · tổng ${totalArea.toFixed(1)} ha`}
                    </p>
                </div>

                {/* Danh sách có scroll, co giãn theo chiều cao panel trên desktop */}
                <div
                    className={`flex-1 min-h-0 max-h-[400px] lg:max-h-none overflow-y-auto space-y-2.5 pr-2 custom-scrollbar transition-opacity duration-200 ${
                        loading ? "opacity-60 pointer-events-none" : "opacity-100"
                    }`}
                >
                    {formattedPonds.map((pond) => (
                        <PondListItem
                            key={pond.id}
                            pond={pond}
                            isSelected={pond.id === selectedId}
                            onClick={(p) => onSelect?.(p.id)}
                            showAssignmentInfo={showAssignmentInfo}
                            onAssignFarmer={
                                onAssignFarmer
                                    ? () => onAssignFarmer(pond.raw)
                                    : undefined
                            }
                        />
                    ))}
                </div>
            </div>

            {/* Phân trang đặt trực tiếp bên trong bảng Danh sách ao nuôi */}
            {pagination && pagination.totalPages > 1 && (
                <Pagination
                    currentPage={pagination.page}
                    totalPages={pagination.totalPages}
                    pageSize={pagination.limit || 10}
                    totalItems={pagination.total}
                    onPageChange={(p) => onPageChange?.(p)}
                    itemLabel="vuông nuôi"
                    compact={true}
                    className="shrink-0 mt-4 pt-3.5 border-t border-(--panel-border)"
                />
            )}
        </div>
    );
});

export default PondList;
