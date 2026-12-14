import React, { useState, useEffect, useId } from "react";
import { X, Sprout, Layers, Hash, Sparkles, Loader2, AlertCircle } from "lucide-react";
import type { ShrimpBatch, CreateCropPayload, UpdateCropPayload } from "../../../types/Crop";
import type { Pond } from "../../../types/Pond";
import Dropdown, { type DropdownOption } from "../../../components/Dropdown";
import { useModalEscape, useModalZIndex } from "../../../utils/modalStack";

interface CropFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateCropPayload | UpdateCropPayload) => Promise<void>;
  initialData?: ShrimpBatch | null;
  ponds: Pond[];
}

const COMMON_SPECIES = [
  "Tôm thẻ chân trắng (Litopenaeus vannamei)",
  "Tôm sú (Penaeus monodon)",
  "Tôm càng xanh (Macrobrachium rosenbergii)",
];

export const CropFormModal: React.FC<CropFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  ponds,
}) => {
  const isEditing = !!initialData;
  const zIndex = useModalZIndex(isOpen, 100);
  const titleId = useId();
  useModalEscape(isOpen, onClose);

  const [pondId, setPondId] = useState("");
  const [stockingDate, setStockingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [initialQuantity, setInitialQuantity] = useState<number | "">("");
  const [shrimpSpecies, setShrimpSpecies] = useState(COMMON_SPECIES[0]);
  const [expectedHarvestDate, setExpectedHarvestDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const pondOptions: DropdownOption[] = ponds.map((p) => {
    const id = p.pondId || p.id || "";
    const area = p.areaM2 ? `${p.areaM2.toLocaleString()} m²` : p.area ? `${p.area} ha` : undefined;
    return {
      label: p.name || p.pondName || `Vuông ${id}`,
      value: id,
      badge: area,
    };
  });

  useEffect(() => {
    if (initialData) {
      setPondId(initialData.pondId || "");
      setStockingDate(initialData.stockingDate ? initialData.stockingDate.slice(0, 10) : "");
      setInitialQuantity(Number(initialData.initialQuantity) || "");
      setShrimpSpecies(initialData.shrimpSpecies || COMMON_SPECIES[0]);
      setExpectedHarvestDate(
        initialData.expectedHarvestDate ? initialData.expectedHarvestDate.slice(0, 10) : ""
      );
    } else {
      setPondId(ponds[0]?.pondId || ponds[0]?.id || "");
      setStockingDate(new Date().toISOString().slice(0, 10));
      setInitialQuantity("");
      setShrimpSpecies(COMMON_SPECIES[0]);
      setExpectedHarvestDate("");
    }
    setErrorMsg("");
  }, [initialData, isOpen, ponds]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pondId) {
      setErrorMsg("Vui lòng chọn vuông nuôi.");
      return;
    }
    if (!stockingDate) {
      setErrorMsg("Vui lòng chọn ngày thả giống.");
      return;
    }
    if (!initialQuantity || Number(initialQuantity) <= 0) {
      setErrorMsg("Số lượng giống ban đầu phải lớn hơn 0.");
      return;
    }
    if (!shrimpSpecies.trim()) {
      setErrorMsg("Vui lòng nhập hoặc chọn loài tôm.");
      return;
    }
    if (expectedHarvestDate && expectedHarvestDate < stockingDate) {
      setErrorMsg("Ngày dự kiến thu hoạch không được trước ngày thả giống.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");
      await onSubmit({
        pondId,
        stockingDate,
        initialQuantity: Number(initialQuantity),
        shrimpSpecies: shrimpSpecies.trim(),
        expectedHarvestDate: expectedHarvestDate || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Đã xảy ra lỗi khi lưu thông tin vụ nuôi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-14 sm:top-16 flex items-center justify-center p-4 bg-[var(--bg-overlay)] backdrop-blur-md animate-fadeIn"
    >
      <div className="w-full max-w-xl max-h-full overflow-y-auto rounded-2xl border border-[var(--panel-border-strong)] bg-[var(--surface)] shadow-2xl text-left flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--divider)] px-6 py-4 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/30">
              <Sprout size={18} />
            </div>
            <div>
              <h3 id={titleId} className="text-base sm:text-lg font-bold text-[var(--text-heading)]">
                {isEditing ? "Cập nhật vụ nuôi" : "Tạo vụ nuôi mới"}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isEditing
                  ? "Chỉnh sửa thông tin thả giống và chu kỳ vụ nuôi"
                  : "Đăng ký chu kỳ vụ nuôi tôm mới cho vuông nuôi"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[var(--danger-on-subtle)] text-xs flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Row 1: Chọn ao nuôi */}
          <div className="relative z-30">
            <label className="block text-xs font-semibold text-[var(--text-body)] mb-1.5">
              Vuông nuôi <span className="text-rose-400">*</span>
            </label>
            <Dropdown
              value={pondId}
              options={pondOptions}
              onChange={setPondId}
              disabled={isEditing}
              icon={<Layers size={15} className="text-cyan-400" />}
              placeholder="Chọn vuông nuôi"
              searchPlaceholder="Tìm vuông nuôi..."
            />
            {isEditing && (
              <span className="text-[11px] text-slate-400 mt-1 block italic">
                * Không thể đổi vuông nuôi khi vụ nuôi đã được tạo.
              </span>
            )}
          </div>

          {/* Row 2: Loài tôm */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-body)] mb-1.5">
              Loài tôm nuôi <span className="text-rose-400">*</span>
            </label>
            <div className="space-y-2">
              <input
                type="text"
                value={shrimpSpecies}
                onChange={(e) => setShrimpSpecies(e.target.value)}
                placeholder="Nhập tên loài tôm..."
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-white outline-none focus:border-teal-400"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {COMMON_SPECIES.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setShrimpSpecies(sp)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      shrimpSpecies === sp
                        ? "bg-teal-500/25 border border-teal-500/40 text-teal-300"
                        : "bg-[var(--surface-sunken)] border border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {sp.split(" (")[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Số lượng giống ban đầu */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-body)] mb-1.5">
              Số lượng con giống thả ban đầu (con) <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Hash size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="number"
                min="1"
                step="1"
                value={initialQuantity}
                onChange={(e) => setInitialQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="Ví dụ: 100000"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-white outline-none focus:border-teal-400 font-mono"
                required
              />
            </div>
          </div>

          {/* Row 4: Ngày thả giống & Ngày dự kiến thu hoạch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-body)] mb-1.5">
                Ngày thả giống <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                value={stockingDate}
                onChange={(e) => setStockingDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-white outline-none focus:border-teal-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-body)] mb-1.5">
                Ngày dự kiến thu hoạch
              </label>
              <input
                type="date"
                value={expectedHarvestDate}
                onChange={(e) => setExpectedHarvestDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-white outline-none focus:border-teal-400"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[var(--divider)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-white transition cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-teal-400 to-teal-500 text-[#041920] text-xs sm:text-sm font-bold hover:brightness-110 shadow-lg shadow-teal-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  <span>{isEditing ? "Cập nhật vụ nuôi" : "Tạo vụ nuôi"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CropFormModal;
