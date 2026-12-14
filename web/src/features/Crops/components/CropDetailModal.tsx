import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Sprout,
  Scale,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  TrendingUp,
  Hash,
} from "lucide-react";
import type {
  ShrimpBatch,
  HarvestLog,
  HarvestSummary,
  CropDensity,
} from "../../../types/Crop";
import {
  getCropDensity,
  getCropHarvests,
  getCropHarvestSummary,
  createHarvest,
} from "../../../services/cropApi";
import { formatVietnamDate } from "../../../utils/date";
import { useModalZIndex } from "../../../utils/modalStack";

interface CropDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  crop: ShrimpBatch | null;
  canRecordHarvest?: boolean;
}

export const CropDetailModal: React.FC<CropDetailModalProps> = ({
  isOpen,
  onClose,
  crop,
  canRecordHarvest = true,
}) => {
  const zIndex = useModalZIndex(isOpen, 100);

  const [density, setDensity] = useState<CropDensity | null>(null);
  const [summary, setSummary] = useState<HarvestSummary | null>(null);
  const [harvests, setHarvests] = useState<HarvestLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Harvest record form state
  const [isAddingHarvest, setIsAddingHarvest] = useState(false);
  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [harvestWeightKg, setHarvestWeightKg] = useState<number | "">("");
  const [harvestQuantity, setHarvestQuantity] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [submittingHarvest, setSubmittingHarvest] = useState(false);
  const [formError, setFormError] = useState("");

  const batchId = crop?.batchId;

  const loadCropDetails = useCallback(async () => {
    if (!batchId) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const [densityRes, summaryRes, harvestsRes] = await Promise.all([
        getCropDensity(batchId).catch(() => null),
        getCropHarvestSummary(batchId).catch(() => null),
        getCropHarvests(batchId).catch(() => []),
      ]);
      setDensity(densityRes);
      setSummary(summaryRes);
      setHarvests(harvestsRes);
    } catch (err: any) {
      console.error("Lỗi khi tải chi tiết vụ nuôi:", err);
      setErrorMsg(err.message || "Không thể tải dữ liệu vụ nuôi và thu hoạch.");
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    if (isOpen && batchId) {
      loadCropDetails();
      setIsAddingHarvest(false);
      setHarvestDate(new Date().toISOString().slice(0, 10));
      setHarvestWeightKg("");
      setHarvestQuantity("");
      setNote("");
      setFormError("");
    }
  }, [isOpen, batchId, loadCropDetails]);

  if (!isOpen || !crop) return null;

  // Days of culture (DOC)
  const calculateDoc = () => {
    try {
      const start = new Date(crop.stockingDate).getTime();
      const now = new Date().getTime();
      const days = Math.floor((now - start) / (1000 * 60 * 60 * 24));
      return Math.max(0, days);
    } catch {
      return 0;
    }
  };

  const handleCreateHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId) return;

    if (!harvestDate) {
      setFormError("Vui lòng chọn ngày thu hoạch.");
      return;
    }
    if (harvestDate < crop.stockingDate) {
      setFormError("Ngày thu hoạch không được trước ngày thả giống.");
      return;
    }
    if (!harvestWeightKg || Number(harvestWeightKg) <= 0) {
      setFormError("Khối lượng thu hoạch (kg) phải lớn hơn 0.");
      return;
    }

    try {
      setSubmittingHarvest(true);
      setFormError("");
      await createHarvest(batchId, {
        harvestDate,
        harvestWeightKg: Number(harvestWeightKg),
        harvestQuantity: harvestQuantity !== "" ? Number(harvestQuantity) : undefined,
        note: note.trim() || undefined,
      });

      setIsAddingHarvest(false);
      setHarvestWeightKg("");
      setHarvestQuantity("");
      setNote("");
      await loadCropDetails();
    } catch (err: any) {
      setFormError(err.message || "Không thể ghi nhận đợt thu hoạch.");
    } finally {
      setSubmittingHarvest(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-950/80 border border-teal-500/50 text-teal-300">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
            <span>Đang nuôi</span>
          </span>
        );
      case "HARVESTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--success-subtle)] border border-emerald-500/50 text-[var(--success-on-subtle)]">
            <CheckCircle2 size={12} />
            <span>Đã thu hoạch</span>
          </span>
        );
      case "FAILED":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--danger-subtle)] border border-rose-500/50 text-[var(--danger-on-subtle)]">
            <AlertTriangle size={12} />
            <span>Thất bại</span>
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
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--divider)] px-6 py-4 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/30">
              <Sprout size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-[var(--text-heading)]">
                  {crop.shrimpSpecies}
                </h3>
                {getStatusBadge(crop.status)}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Vuông nuôi: <span className="text-[var(--brand-on-subtle)] font-semibold">{crop.pond?.name || crop.pond?.pondName || "Chưa rõ"}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[var(--danger-on-subtle)] text-xs flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* DOC */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Clock size={12} className="text-teal-400" />
                <span>Số ngày nuôi (DOC)</span>
              </div>
              <div className="text-lg font-bold font-mono text-white mt-1">
                {calculateDoc()} <span className="text-xs font-normal text-slate-400">ngày</span>
              </div>
            </div>

            {/* Initial Quantity */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Hash size={12} className="text-cyan-400" />
                <span>Con giống ban đầu</span>
              </div>
              <div className="text-lg font-bold font-mono text-[var(--brand-on-subtle)] mt-1">
                {Number(crop.initialQuantity).toLocaleString()} <span className="text-xs font-normal text-slate-400">con</span>
              </div>
            </div>

            {/* Density */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <TrendingUp size={12} className="text-amber-400" />
                <span>Mật độ thả giống</span>
              </div>
              <div className="text-lg font-bold font-mono text-[var(--warning-on-subtle)] mt-1">
                {density?.initialDensity ? Math.round(density.initialDensity) : "--"}{" "}
                <span className="text-xs font-normal text-slate-400">con/m²</span>
              </div>
            </div>

            {/* Total Harvest Weight */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Scale size={12} className="text-emerald-400" />
                <span>Tổng sản lượng thu</span>
              </div>
              <div className="text-lg font-bold font-mono text-[var(--success-on-subtle)] mt-1">
                {summary?.totalWeightKg ? summary.totalWeightKg.toLocaleString() : 0}{" "}
                <span className="text-xs font-normal text-slate-400">kg</span>
              </div>
            </div>
          </div>

          {/* Dates & Specifications */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--panel-border)] text-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-[var(--text-subtle)] block">Ngày thả giống:</span>
              <strong className="text-white font-mono mt-0.5 block">{formatVietnamDate(crop.stockingDate)}</strong>
            </div>
            <div>
              <span className="text-[var(--text-subtle)] block">Dự kiến thu hoạch:</span>
              <strong className="text-white font-mono mt-0.5 block">
                {crop.expectedHarvestDate ? formatVietnamDate(crop.expectedHarvestDate) : "Chưa xác định"}
              </strong>
            </div>
            <div>
              <span className="text-[var(--text-subtle)] block">Diện tích ao:</span>
              <strong className="text-teal-300 font-mono mt-0.5 block">
                {density?.pondAreaM2 ? `${density.pondAreaM2.toLocaleString()} m²` : "Chưa cập nhật"}
              </strong>
            </div>
          </div>

          {/* Harvest Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--divider)]">
              <div className="flex items-center gap-2">
                <Scale size={16} className="text-emerald-400" />
                <h4 className="text-sm font-bold text-[var(--text-heading)]">
                  Nhật ký thu hoạch ({summary?.harvestCount ?? harvests.length} đợt)
                </h4>
              </div>

              {canRecordHarvest && crop.status === "ACTIVE" && !isAddingHarvest && (
                <button
                  type="button"
                  onClick={() => setIsAddingHarvest(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[var(--success-on-subtle)] text-xs font-semibold transition cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Ghi nhận thu hoạch</span>
                </button>
              )}
            </div>

            {/* Add Harvest Form */}
            {isAddingHarvest && (
              <form onSubmit={handleCreateHarvest} className="p-4 rounded-2xl border border-emerald-500/40 bg-[var(--success-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-[var(--success-on-subtle)] uppercase tracking-wider flex items-center gap-1.5">
                    <Plus size={13} />
                    Thêm đợt thu hoạch mới
                  </h5>
                  <button
                    type="button"
                    onClick={() => setIsAddingHarvest(false)}
                    className="text-slate-400 hover:text-white text-xs cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                </div>

                {formError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[var(--danger-on-subtle)] text-xs flex items-center gap-2">
                    <AlertTriangle size={14} />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                      Ngày thu hoạch <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="date"
                      value={harvestDate}
                      onChange={(e) => setHarvestDate(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                      Sản lượng thu hoạch (kg) <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={harvestWeightKg}
                      onChange={(e) => setHarvestWeightKg(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder="Ví dụ: 1250.5"
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                      Số lượng con ước tính (tùy chọn)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={harvestQuantity}
                      onChange={(e) => setHarvestQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder="Ví dụ: 50000"
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                    Ghi chú đợt thu
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Thu tỉa đợt 1, kích cỡ 35 con/kg..."
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingHarvest(false)}
                    className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white transition cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submittingHarvest}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow transition cursor-pointer disabled:opacity-50"
                  >
                    {submittingHarvest && <Loader2 size={13} className="animate-spin" />}
                    <span>Lưu đợt thu hoạch</span>
                  </button>
                </div>
              </form>
            )}

            {/* List Harvests */}
            {loading ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                <Loader2 size={16} className="animate-spin text-teal-400" />
                <span>Đang tải danh sách thu hoạch...</span>
              </div>
            ) : harvests.length === 0 ? (
              <div className="p-8 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] text-center text-xs text-[var(--text-muted)]">
                Chưa có đợt thu hoạch nào được ghi nhận cho vụ nuôi này.
              </div>
            ) : (
              <div className="space-y-2">
                {harvests.map((h, idx) => (
                  <div
                    key={h.harvestLogId || idx}
                    className="p-3.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold font-mono">
                        #{harvests.length - idx}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white font-mono text-sm">
                            {Number(h.harvestWeightKg).toLocaleString()} kg
                          </span>
                          {h.harvestQuantity && (
                            <span className="text-[11px] text-slate-400 font-mono">
                              (~{Number(h.harvestQuantity).toLocaleString()} con)
                            </span>
                          )}
                        </div>
                        {h.note && (
                          <div className="text-[11px] text-[var(--text-body)] italic mt-0.5">
                            "{h.note}"
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right text-[11px] text-[var(--text-subtle)] font-mono self-end sm:self-auto">
                      Ngày thu: {formatVietnamDate(h.harvestDate)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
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
    </div>
  );
};

export default CropDetailModal;
