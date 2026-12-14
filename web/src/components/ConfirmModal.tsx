import React, { useId } from "react";
import { AlertTriangle, CheckCircle2, Trash2, X, Info } from "lucide-react";
import { useModalEscape, useModalZIndex } from "../utils/modalStack";

export interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "info" | "success";
  loading?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Xác nhận",
  cancelText = "Hủy",
  variant = "warning",
  loading = false,
}) => {
  const zIndex = useModalZIndex(isOpen, 100);
  const titleId = useId();
  useModalEscape(isOpen, onClose, loading);

  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case "danger":
        return {
          icon: <Trash2 className="w-6 h-6 text-[var(--danger-on-subtle)]" />,
          iconBg: "bg-[var(--danger-subtle)] border-[var(--danger-on-subtle)]/30",
          btnColor: "bg-[var(--danger-bg)] hover:opacity-90 text-[var(--danger-fg)]",
        };
      case "success":
        return {
          icon: <CheckCircle2 className="w-6 h-6 text-[var(--success-on-subtle)]" />,
          iconBg: "bg-[var(--success-subtle)] border-[var(--success-on-subtle)]/30",
          btnColor: "bg-[var(--success-solid)] hover:opacity-90 text-[var(--success-fg)]",
        };
      case "info":
        return {
          icon: <Info className="w-6 h-6 text-[var(--info-on-subtle)]" />,
          iconBg: "bg-[var(--info-subtle)] border-[var(--info-on-subtle)]/30",
          btnColor: "bg-[var(--info-bg)] hover:opacity-90 text-[var(--info-fg)]",
        };
      case "warning":
      default:
        return {
          icon: <AlertTriangle className="w-6 h-6 text-[var(--warning-on-subtle)]" />,
          iconBg: "bg-[var(--warning-subtle)] border-[var(--warning-on-subtle)]/30",
          btnColor: "bg-[var(--warning-solid)] hover:opacity-90 text-[var(--warning-fg)]",
        };
    }
  };

  const style = getVariantStyles();

  return (
    <div
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-14 sm:top-16 flex items-center justify-center p-4 bg-[var(--bg-overlay)] animate-fadeIn"
    >
      <div className="w-full max-w-md max-h-[min(85dvh,48rem)] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl text-left flex flex-col gap-4 relative">
        {/* Header Icon + Close */}
        <div className="flex items-start justify-between">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl border ${style.iconBg}`}>
            {style.icon}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Đóng"
            className="p-2 -mr-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--panel-highlight)] transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div>
          <h3 id={titleId} className="text-lg font-bold text-[var(--text-heading)] tracking-tight leading-snug">
            {title}
          </h3>
          <div className="text-xs sm:text-sm text-[var(--text-body)] mt-1.5 leading-relaxed">
            {description}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-[var(--divider)] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold text-[var(--text-body)] hover:text-[var(--text-heading)] hover:bg-[var(--panel-highlight)] transition cursor-pointer disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:opacity-60 flex items-center gap-2 ${style.btnColor}`}
          >
            {loading ? (
              <span>Đang xử lý...</span>
            ) : (
              <span>{confirmText}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
