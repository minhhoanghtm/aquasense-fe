import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  X,
  Waves,
  Maximize2,
  Calendar,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
  Plus,
  Trash2,
  Unlink,
  CheckCircle2,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { Farm } from "../../../types/Farm";
import type { Pond } from "../../../types/Pond";
import { getFarmPonds, getFarms } from "../../../services/farmApi";
import {
  createPond,
  deletePond,
  getAllPondsPage,
  updatePond,
  type CreatePondPayload,
} from "../../../services/pondApi";
import { getCurrentUser } from "../../../services/authApi";
import { invalidatePondsCache } from "../../../hooks/usePonds";
import Dropdown from "../../../components/Dropdown";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { PondFormModal } from "../../Ponds/components/PondFormModal";
import { formatVietnamDate } from "../../../utils/date";
import { useModalZIndex } from "../../../utils/modalStack";

interface FarmPondsModalProps {
  isOpen: boolean;
  onClose: () => void;
  farm: Farm | null;
  onUpdated?: () => Promise<void> | void;
}

export const FarmPondsModal: React.FC<FarmPondsModalProps> = ({
  isOpen,
  onClose,
  farm,
  onUpdated,
}) => {
  const [ponds, setPonds] = useState<Pond[]>([]);
  const [availablePonds, setAvailablePonds] = useState<Pond[]>([]);
  const [farmNameMap, setFarmNameMap] = useState<Record<string, string>>({});
  const [selectedPondToAdd, setSelectedPondToAdd] = useState("");
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    isOpen: boolean;
    mode: "detach" | "delete";
    pond: Pond | null;
    loading: boolean;
  }>({ isOpen: false, mode: "detach", pond: null, loading: false });

  const role = getCurrentUser()?.role?.toUpperCase();
  const isAdmin = role === "ADMIN";
  const isManager = role === "MANAGER";
  const canManage = isAdmin || isManager;
  const requiresManagerForAdmin = isAdmin && Boolean(farm && !farm.ownerId);

  const fetchPonds = useCallback(async () => {
    if (!farm) return;
    setLoading(true);
    setError(null);
    try {
      const [farmPondsData, allPondsPage, farmsPage] = await Promise.all([
        getFarmPonds(farm.farmId),
        canManage ? getAllPondsPage().catch(() => null) : Promise.resolve(null),
        canManage ? getFarms({ limit: 100 }).catch(() => null) : Promise.resolve(null),
      ]);
      const nextFarmNameMap: Record<string, string> = { [farm.farmId]: farm.farmName };
      for (const item of farmsPage?.data ?? []) {
        if (item.farmId && item.farmName) {
          nextFarmNameMap[item.farmId] = item.farmName;
        }
      }
      setFarmNameMap(nextFarmNameMap);
      setPonds(farmPondsData);
      if (allPondsPage?.data) {
        setAvailablePonds(
          allPondsPage.data.filter((p) => p.farmId !== farm.farmId),
        );
      } else {
        setAvailablePonds([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách vuông nuôi của trại này.");
    } finally {
      setLoading(false);
    }
  }, [farm, canManage]);

  useEffect(() => {
    if (isOpen && farm) {
      setSelectedPondToAdd("");
      setFeedback(null);
      fetchPonds();
    } else {
      setPonds([]);
      setAvailablePonds([]);
      setFarmNameMap({});
      setSelectedPondToAdd("");
      setError(null);
      setFeedback(null);
      setIsCreateOpen(false);
      setConfirmAction({ isOpen: false, mode: "detach", pond: null, loading: false });
    }
  }, [isOpen, farm, fetchPonds]);

  const zIndex = useModalZIndex(isOpen, 100);

  const freePondCount = useMemo(
    () => availablePonds.filter((p) => !p.farmId).length,
    [availablePonds],
  );

  const candidateOptions = useMemo(() => {
    const sorted = [...availablePonds].sort((a, b) => {
      const aAssigned = a.farmId ? 1 : 0;
      const bAssigned = b.farmId ? 1 : 0;
      return aAssigned - bAssigned;
    });

    return sorted
      .map((p) => {
        const id = p.pondId || p.id || "";
        const label = p.pondName || p.name || "Ao nuôi";
        const isAssignedElsewhere = Boolean(p.farmId);
        const currentFarm =
          p.farm?.farmName ||
          p.farmName ||
          (p.farmId ? farmNameMap[p.farmId] : undefined) ||
          "trang trại khác";
        return {
          value: id,
          label,
          disabled: isAssignedElsewhere,
          badge: isAssignedElsewhere ? "Đã có trại" : undefined,
          description: isAssignedElsewhere
            ? `Đã thuộc: ${currentFarm} (gỡ khỏi trại cũ trước)`
            : "Chưa thuộc trại nào — có thể gán",
        };
      })
      .filter((o) => Boolean(o.value));
  }, [availablePonds, farmNameMap]);

  const selectedCandidate = useMemo(
    () => availablePonds.find((p) => (p.pondId || p.id) === selectedPondToAdd),
    [availablePonds, selectedPondToAdd],
  );

  if (!isOpen || !farm) return null;

  const notifyAfterMutation = async (text: string) => {
    setFeedback({ text, type: "success" });
    invalidatePondsCache();
    await Promise.all([fetchPonds(), Promise.resolve(onUpdated?.())]);
  };

  const handleAssignExistingPond = async () => {
    if (!selectedPondToAdd || requiresManagerForAdmin) return;
    const target = availablePonds.find((p) => (p.pondId || p.id) === selectedPondToAdd);
    if (target?.farmId && target.farmId !== farm.farmId) {
      const currentFarm =
        target.farm?.farmName ||
        target.farmName ||
        farmNameMap[target.farmId] ||
        "trang trại khác";
      setFeedback({
        text: `Không thể gán: Vuông "${target.pondName || target.name || "này"}" đã thuộc ${currentFarm}. Vui lòng gỡ khỏi trại cũ trước khi gán.`,
        type: "error",
      });
      return;
    }

    try {
      setMutating(true);
      setFeedback(null);
      await updatePond(selectedPondToAdd, { farmId: farm.farmId });
      setSelectedPondToAdd("");
      await notifyAfterMutation(
        `Đã thêm vuông "${target?.pondName || target?.name || "ao nuôi"}" vào trại ${farm.farmName}!`,
      );
    } catch (err: unknown) {
      setFeedback({
        text: err instanceof Error ? err.message : "Không thể thêm vuông nuôi vào trại.",
        type: "error",
      });
    } finally {
      setMutating(false);
    }
  };

  const handleCreatePondInFarm = async (payload: CreatePondPayload) => {
    await createPond({
      ...payload,
      farmId: farm.farmId,
      ...(isAdmin && farm.ownerId ? { userId: farm.ownerId } : {}),
    });
    await notifyAfterMutation(`Đã tạo vuông nuôi "${payload.pondName}" trong trại ${farm.farmName}!`);
  };

  const handleConfirmPondAction = async () => {
    if (!confirmAction.pond) return;
    const pondId = confirmAction.pond.pondId || confirmAction.pond.id;
    const pondLabel = confirmAction.pond.pondName || confirmAction.pond.name || "vuông nuôi";
    if (!pondId) return;

    setConfirmAction((prev) => ({ ...prev, loading: true }));
    try {
      if (confirmAction.mode === "detach") {
        await updatePond(pondId, { farmId: null });
        setConfirmAction({ isOpen: false, mode: "detach", pond: null, loading: false });
        await notifyAfterMutation(`Đã gỡ "${pondLabel}" khỏi trại ${farm.farmName}!`);
      } else {
        await deletePond(pondId);
        setConfirmAction({ isOpen: false, mode: "delete", pond: null, loading: false });
        await notifyAfterMutation(`Đã xóa vuông nuôi "${pondLabel}" thành công!`);
      }
    } catch (err: unknown) {
      setFeedback({
        text: err instanceof Error ? err.message : "Thao tác với vuông nuôi thất bại.",
        type: "error",
      });
      setConfirmAction((prev) => ({ ...prev, loading: false }));
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Đang nuôi
          </span>
        );
      case "HARVESTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Đã thu hoạch
          </span>
        );
      case "EMPTY":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-500/10 border border-gray-500/20 text-gray-400">
            <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />
            Ao trống
          </span>
        );
    }
  };

  return (
    <div
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      className="fixed inset-x-0 bottom-0 top-14 sm:top-16 flex items-center justify-center p-4 bg-[var(--bg-overlay)] backdrop-blur-md animate-fadeIn"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--panel-border-strong)] bg-[var(--surface)] shadow-2xl text-left flex flex-col max-h-full">
        {/* Header - Edge-to-edge */}
        <div className="flex items-center justify-between border-b border-[var(--divider)] px-6 py-4 bg-[var(--surface)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-[var(--brand-on-subtle)]">
              <Waves size={20} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-heading)]">
                Danh sách vuông nuôi trực thuộc
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Trang trại: <strong className="text-teal-300 font-semibold">{farm.farmName}</strong>
                {farm.address ? ` · ${farm.address}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchPonds}
              disabled={loading}
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Tải lại danh sách"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content body - distinct scroll container with inner padding */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-[var(--success-on-subtle)]"
                  : "bg-rose-500/10 border-rose-500/30 text-[var(--danger-on-subtle)]"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 size={15} className="shrink-0" />
              ) : (
                <AlertCircle size={15} className="shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {canManage && (
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] p-4 space-y-3">
              {requiresManagerForAdmin && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[var(--warning-on-subtle)] text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    Trại nuôi này chưa được phân công Quản lý phụ trách. Hãy phân công Quản lý cho trại trước khi thêm hoặc chuyển vuông nuôi vào đây.
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex-1 min-w-0">
                  <Dropdown
                    value={selectedPondToAdd}
                    options={candidateOptions}
                    onChange={setSelectedPondToAdd}
                    placeholder={
                      freePondCount > 0
                        ? "Chọn vuông nuôi chưa thuộc trại để gán..."
                        : "Không có vuông nuôi trống (chưa thuộc trại nào)"
                    }
                    searchPlaceholder="Tìm vuông nuôi..."
                    disabled={requiresManagerForAdmin || mutating || candidateOptions.length === 0}
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleAssignExistingPond}
                    disabled={!selectedPondToAdd || Boolean(selectedCandidate?.farmId) || requiresManagerForAdmin || mutating}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-[var(--brand-on-subtle)] border border-cyan-500/30 text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                    <span>Gán vào trại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    disabled={requiresManagerForAdmin || mutating}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#2dd4c3] to-[#159d96] text-[#041920] text-xs font-bold hover:brightness-110 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                    <span>Tạo vuông mới</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-14 text-[var(--text-muted)] gap-3">
              <Loader2 size={28} className="animate-spin text-teal-400" />
              <span className="text-xs">Đang tải danh sách vuông nuôi của trại...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[var(--danger-on-subtle)] text-xs flex items-start gap-2.5 my-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : ponds.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 border border-white/10 text-[var(--text-muted)] mb-3">
                <Waves size={26} />
              </div>
              <h4 className="text-sm font-bold text-[var(--text-heading)]">
                Chưa có vuông nuôi nào
              </h4>
              <p className="text-xs text-[var(--text-muted)] max-w-sm mt-1 leading-relaxed">
                Trại nuôi này hiện chưa có vuông nuôi nào trực thuộc. Bạn có thể chọn vuông nuôi có sẵn hoặc tạo vuông nuôi mới ở thanh công cụ phía trên.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)] px-0.5">
                <span>
                  Tổng cộng: <strong className="text-white font-semibold">{ponds.length}</strong> vuông nuôi
                </span>
                <Link
                  to={`/monitoring?farmId=${encodeURIComponent(farm.farmId)}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-medium"
                >
                  <span>Mở bảng giám sát vuông nuôi</span>
                  <ExternalLink size={12} />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {ponds.map((pond) => {
                  const rawArea = pond.areaM2 ?? (pond.area ? pond.area * 10000 : 0);
                  const formattedArea =
                    rawArea >= 10000
                      ? `${(rawArea / 10000).toFixed(2)} ha`
                      : `${Math.round(rawArea).toLocaleString("vi-VN")} m²`;

                  const rawDepth = pond.depthM ?? (pond as any).depth;
                  const formattedDepth =
                    rawDepth !== undefined && rawDepth !== null && !isNaN(Number(rawDepth))
                      ? `${parseFloat(Number(rawDepth).toFixed(2))} m`
                      : "—";

                  const density = pond.shrimpDensity ?? (pond as any).density;
                  const formattedDensity =
                    density !== undefined && density !== null
                      ? `${density} con/m²`
                      : "—";

                  return (
                    <div
                      key={pond.pondId || pond.id}
                      className="p-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] hover:border-cyan-500/50 transition flex flex-col justify-between gap-3 text-left shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <h4 className="text-sm font-bold text-[var(--text-heading)] line-clamp-1">
                            {pond.pondName || pond.name}
                          </h4>
                          {getStatusBadge(pond.status)}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-body)]">
                          <div className="flex items-center gap-1.5">
                            <Maximize2 size={13} className="text-[var(--text-subtle)] shrink-0" />
                            <span>{formattedArea}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[var(--text-subtle)]">Sâu:</span>
                            <span className="font-medium text-[var(--text-primary)]">
                              {formattedDepth}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[var(--text-subtle)]">Mật độ:</span>
                            <span className="font-medium text-[var(--text-primary)]">
                              {formattedDensity}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[var(--text-muted)] text-[11px]">
                            <Calendar size={12} className="text-[var(--text-subtle)] shrink-0" />
                            <span>{formatVietnamDate(pond.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      {(pond.location || canManage) && (
                        <div className="border-t border-[var(--border-strong)] pt-2.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--text-muted)] truncate">
                            {pond.location ? `Vị trí: ${pond.location}` : ""}
                          </span>
                          {canManage && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmAction({
                                      isOpen: true,
                                      mode: "detach",
                                      pond,
                                      loading: false,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 text-[var(--warning-on-subtle)] hover:bg-amber-500/20 text-[11px] font-medium transition cursor-pointer"
                                  title="Gỡ vuông nuôi ra khỏi trại này"
                                >
                                  <Unlink size={12} />
                                  <span>Gỡ</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    isOpen: true,
                                    mode: "delete",
                                    pond,
                                    loading: false,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-500/30 bg-rose-500/10 text-[var(--danger-on-subtle)] hover:bg-rose-500/20 text-[11px] font-medium transition cursor-pointer"
                                title="Xóa vuông nuôi khỏi hệ thống"
                              >
                                <Trash2 size={12} />
                                <span>Xóa</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer - Edge-to-edge */}
        <div className="border-t border-[var(--divider)] px-6 py-3.5 bg-[var(--surface)] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-cyan-500/10 text-[var(--brand-on-subtle)] border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/20 transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>

      <PondFormModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreatePondInFarm}
        farms={[farm]}
      />

      <ConfirmModal
        isOpen={confirmAction.isOpen}
        onClose={() => setConfirmAction({ isOpen: false, mode: "detach", pond: null, loading: false })}
        onConfirm={handleConfirmPondAction}
        title={confirmAction.mode === "detach" ? "Gỡ vuông nuôi khỏi trại" : "Xóa vuông nuôi"}
        description={
          confirmAction.mode === "detach" ? (
            <span>
              Bạn có muốn gỡ vuông nuôi{" "}
              <strong className="text-white">{confirmAction.pond?.pondName || confirmAction.pond?.name}</strong>{" "}
              khỏi trại <strong className="text-teal-300">{farm.farmName}</strong> không? (Vuông nuôi vẫn được giữ lại trong hệ thống ở trạng thái chưa thuộc trại.)
            </span>
          ) : (
            <span>
              Bạn có chắc chắn muốn xóa vĩnh viễn vuông nuôi{" "}
              <strong className="text-white">{confirmAction.pond?.pondName || confirmAction.pond?.name}</strong>{" "}
              khỏi hệ thống không? Hành động này không thể hoàn tác.
            </span>
          )
        }
        confirmText={confirmAction.mode === "detach" ? "Gỡ khỏi trại" : "Xóa vuông nuôi"}
        cancelText="Hủy bỏ"
        variant={confirmAction.mode === "detach" ? "warning" : "danger"}
        loading={confirmAction.loading}
      />
    </div>
  );
};
