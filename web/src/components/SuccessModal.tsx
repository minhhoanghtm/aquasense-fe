import React, { useId } from "react";
import { CheckCircle2, X } from "lucide-react";
import { useModalEscape, useModalZIndex } from "../utils/modalStack";

export interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  confirmText?: string;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({
  isOpen,
  onClose,
  title = "Thành công!",
  message,
  confirmText = "Đóng",
}) => {
  const zIndex = useModalZIndex(isOpen, 100);
  const titleId = useId();
  useModalEscape(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-14 sm:top-16 flex items-center justify-center p-4 bg-[var(--bg-overlay)] animate-fadeIn"
    >
      <div className="w-full max-w-sm max-h-[min(85dvh,48rem)] overflow-y-auto rounded-xl border border-[var(--success-on-subtle)]/30 bg-[var(--surface)] p-6 shadow-2xl text-center flex flex-col items-center gap-4 relative animate-scaleUp">
        {/* Close button top right */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--panel-highlight)] transition cursor-pointer"
        >
          <X size={18} />
        </button>

        {/* Success Icon */}
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--success-subtle)] border border-[var(--success-on-subtle)]/30 text-[var(--success-on-subtle)]">
          <CheckCircle2 size={32} />
        </div>

        {/* Text */}
        <div className="space-y-1.5 px-2">
          <h3 id={titleId} className="text-lg font-bold text-[var(--text-heading)]">
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed">
            {message}
          </p>
        </div>

        {/* Button */}
        <div className="w-full pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 min-h-[40px] rounded-lg bg-[var(--success-solid)] text-[var(--success-fg)] font-bold text-xs sm:text-sm hover:opacity-90 transition cursor-pointer"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SuccessModal;

