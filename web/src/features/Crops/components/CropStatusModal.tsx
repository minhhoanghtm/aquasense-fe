import React, { useId, useState } from "react";
import { X, CheckCircle2, XCircle, AlertTriangle, Loader2 } from "lucide-react";
import type { ShrimpBatch, ShrimpBatchStatus } from "../../../types/Crop";
import { useModalEscape, useModalZIndex } from "../../../utils/modalStack";

interface CropStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  crop: ShrimpBatch | null;
  onConfirm: (status: ShrimpBatchStatus) => Promise<void>;
}

export const CropStatusModal: React.FC<CropStatusModalProps> = ({
  isOpen,
  onClose,
  crop,
  onConfirm,
}) => {
  const [targetStatus, setTargetStatus] = useState<ShrimpBatchStatus>("HARVESTED");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const zIndex = useModalZIndex(isOpen, 100);
  const titleId = useId();
  useModalEscape(isOpen, onClose, submitting);

  if (!isOpen || !crop) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setErrorMsg("");
      await onConfirm(targetStatus);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Không thể cập nhật trạng thái vụ nuôi.");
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
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-[var(--panel-border-strong)] bg-[var(--surface)] shadow-2xl text-left flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--divider)] px-6 py-4 bg-[var(--surface)]">
          <h3 className="text-base font-bold text-[var(--text-heading)]">
            Đổi trạng thái vụ nuôi
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[var(--danger-on-subtle)] text-xs flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <p className="text-xs text-[var(--text-body)]">
            Chuyển trạng thái cho vụ nuôi{" "}
            <strong className="text-teal-300">{crop.shrimpSpecies}</strong> tại{" "}
            <strong className="text-white">{crop.pond?.name || crop.pond?.pondName || "Vuông nuôi"}</strong>:
          </p>

          <div className="space-y-2">
            {/* HARVESTED Option */}
            <div
              onClick={() => setTargetStatus("HARVESTED")}
              className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                targetStatus === "HARVESTED"
                  ? "bg-[var(--warning-subtle)] border-amber-500/60 text-white"
                  : "bg-[var(--surface-sunken)] border-[var(--border-strong)] text-[var(--text-body)] hover:border-amber-500/30"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                  <CheckCircle2 size={18} />
                </div>
                <div>
                  <div className="font-bold text-xs sm:text-sm text-[var(--warning-on-subtle)]">
                    Đã thu hoạch (HARVESTED)
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Đóng vụ nuôi thành công sau khi đã thu hoạch tôm.
                  </div>
                </div>
              </div>
            </div>

            {/* FAILED Option */}
            <div
              onClick={() => setTargetStatus("FAILED")}
              className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                targetStatus === "FAILED"
                  ? "bg-[var(--danger-subtle)] border-rose-500/60 text-white"
                  : "bg-[var(--surface-sunken)] border-[var(--border-strong)] text-[var(--text-body)] hover:border-rose-500/30"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
                  <XCircle size={18} />
                </div>
                <div>
                  <div className="font-bold text-xs sm:text-sm text-[var(--danger-on-subtle)]">
                    Thất bại (FAILED)
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Kết thúc sớm do dịch bệnh, sự cố môi trường hoặc thiên tai.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--divider)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-white transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs sm:text-sm font-bold shadow transition cursor-pointer disabled:opacity-50"
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              <span>Xác nhận chuyển trạng thái</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CropStatusModal;
