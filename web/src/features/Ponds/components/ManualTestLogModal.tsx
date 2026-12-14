import React, { useState, useEffect, useId } from "react";
import { X, TestTube, Plus, Trash2, Edit2, Calendar, AlertCircle, Clock, Undo2 } from "lucide-react";
import ConfirmModal from "../../../components/ConfirmModal";
import SuccessModal from "../../../components/SuccessModal";
import {
  getManualTestLogsPage,
  createManualTestLog,
  updateManualTestLog,
  deleteManualTestLog,
  type ManualTestLogItem,
} from "../../../services/pondApi";
import { getCurrentUser } from "../../../services/authApi";
import type { Pond } from "../../../types/Pond";
import { formatVietnamDateTime } from "../../../utils/date";
import { useModalEscape, useModalZIndex } from "../../../utils/modalStack";

interface ManualTestLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  pond: Pond | null;
}

export const ManualTestLogModal: React.FC<ManualTestLogModalProps> = ({
  isOpen,
  onClose,
  pond,
}) => {
  const [logs, setLogs] = useState<ManualTestLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const currentUser = getCurrentUser();
  const role = currentUser?.role?.toUpperCase();
  const canModify = role === "ADMIN" || role === "MANAGER";

  // Form state
  const [editingLog, setEditingLog] = useState<ManualTestLogItem | null>(null);
  const [nh3Value, setNh3Value] = useState<number | "">("");
  const [no2Value, setNo2Value] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [testedAt, setTestedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal dialog states
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    logId: string;
    logTime: string;
  }>({
    isOpen: false,
    logId: "",
    logTime: "",
  });
  const [isDeleting, setIsDeleting] = useState(false);

  const [successModal, setSuccessModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({
    isOpen: false,
    title: "",
    message: "",
  });

  const pondId = pond?.pondId || pond?.id;

  const fetchLogs = async () => {
    if (!pondId) return;
    try {
      setLoading(true);
      setErrorMsg("");
      const result = await getManualTestLogsPage(pondId, { page, limit: 10, startDate: startDate || undefined, endDate: endDate || undefined });
      setLogs(result.data);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể tải danh sách nhật ký đo");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && pondId) {
      fetchLogs();
      setTestedAt(new Date().toISOString().slice(0, 16));
    }
  }, [isOpen, pondId, page, startDate, endDate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pondId) return;

    if (nh3Value === "" || no2Value === "") {
      setErrorMsg("Vui lòng nhập đầy đủ giá trị đo NH3 và NO2.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg("");

      if (editingLog) {
        await updateManualTestLog(editingLog.logId, {
          nh3Value: Number(nh3Value),
          no2Value: Number(no2Value),
          note: note.trim() || undefined,
          testedAt: new Date(testedAt).toISOString(),
        });

        setSuccessModal({
          isOpen: true,
          title: "Cập nhật thành công!",
          message: `Đã cập nhật kết quả đo: NH3 (${nh3Value} mg/L), NO2 (${no2Value} mg/L).`,
        });
        setEditingLog(null);
      } else {
        await createManualTestLog(pondId, {
          nh3Value: Number(nh3Value),
          no2Value: Number(no2Value),
          note: note.trim() || undefined,
          testedAt: new Date(testedAt).toISOString(),
        });

        setSuccessModal({
          isOpen: true,
          title: "Ghi nhận thành công!",
          message: `Đã lưu kết quả đo thủ công: NH3 (${nh3Value} mg/L), NO2 (${no2Value} mg/L).`,
        });
      }

      setNh3Value("");
      setNo2Value("");
      setNote("");
      setTestedAt(new Date().toISOString().slice(0, 16));
      await fetchLogs();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi khi lưu kết quả đo");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditClick = (log: ManualTestLogItem) => {
    setEditingLog(log);
    setNh3Value(log.nh3Value != null ? Number(log.nh3Value) : "");
    setNo2Value(log.no2Value != null ? Number(log.no2Value) : "");
    setNote(log.note || "");
    try {
      setTestedAt(new Date(log.testedAt).toISOString().slice(0, 16));
    } catch {
      setTestedAt(new Date().toISOString().slice(0, 16));
    }
    setErrorMsg("");
  };

  const handleCancelEdit = () => {
    setEditingLog(null);
    setNh3Value("");
    setNo2Value("");
    setNote("");
    setTestedAt(new Date().toISOString().slice(0, 16));
    setErrorMsg("");
  };

  const handleDeleteClick = (log: ManualTestLogItem) => {
    setDeleteConfirm({
      isOpen: true,
      logId: log.logId,
      logTime: formatVietnamDateTime(log.testedAt),
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm.logId) return;
    try {
      setIsDeleting(true);
      await deleteManualTestLog(deleteConfirm.logId);
      setDeleteConfirm({ isOpen: false, logId: "", logTime: "" });
      setSuccessModal({
        isOpen: true,
        title: "Đã xóa thành công!",
        message: "Đã xóa bản ghi nhật ký đo thủ công thành công.",
      });
      await fetchLogs();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi khi xóa bản ghi");
    } finally {
      setIsDeleting(false);
    }
  };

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
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--panel-border-strong)] bg-[var(--surface)] shadow-2xl text-left flex flex-col max-h-full">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--divider)] px-6 py-4 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <TestTube size={18} />
            </div>
            <div>
              <h3 id={titleId} className="text-base sm:text-lg font-bold text-[var(--text-heading)]">
                Nhật ký đo khí độc thủ công (NH3 / NO2)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Ghi nhận chỉ số kiểm tra mẫu nước định kỳ bằng test kit tại <span className="text-[var(--brand-on-subtle)] font-semibold">{pond?.name || "Vuông nuôi"}</span>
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

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-5">
          {errorMsg && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[var(--danger-on-subtle)] text-xs">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Measurement Log Form */}
          <form onSubmit={handleSave} className="p-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--warning-on-subtle)] flex items-center gap-1.5">
                {editingLog ? <Edit2 size={13} /> : <Plus size={13} />}
                <span>{editingLog ? "Chỉnh sửa bản ghi đo" : "Ghi nhận lần đo mới"}</span>
              </h4>
              {editingLog && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <Undo2 size={12} />
                  <span>Hủy sửa</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* NH3 Input */}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                  Chỉ số NH3 (mg/L) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={nh3Value}
                  onChange={(e) => setNh3Value(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="Ví dụ: 0.05"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none"
                  required
                />
              </div>

              {/* NO2 Input */}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                  Chỉ số NO2 (mg/L) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={no2Value}
                  onChange={(e) => setNo2Value(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="Ví dụ: 0.10"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none"
                  required
                />
              </div>

              {/* Timestamp */}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                  Thời gian lấy mẫu
                </label>
                <input
                  type="datetime-local"
                  value={testedAt}
                  onChange={(e) => setTestedAt(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs text-white outline-none"
                />
              </div>

              {/* Note */}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-body)] mb-1">
                  Ghi chú kết quả
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Mẫu nước trong, sau mưa..."
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {editingLog && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-[#041920] text-xs font-bold hover:brightness-110 shadow transition cursor-pointer disabled:opacity-50"
              >
                {editingLog ? <Edit2 size={14} /> : <Plus size={14} />}
                <span>{isSubmitting ? "Đang lưu..." : editingLog ? "Cập nhật bản ghi" : "Lưu bản ghi"}</span>
              </button>
            </div>
          </form>

          {/* Historical Logs List */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3 flex items-center gap-1.5">
              <Clock size={13} className="text-cyan-400" />
              Lịch sử các lần đo ({total} bản ghi)
            </h4>

            <div className="mb-3 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
              <label>Từ ngày <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} className="ml-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-white" /></label>
              <label>Đến ngày <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} className="ml-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-white" /></label>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                Đang tải lịch sử đo...
              </div>
            ) : errorMsg ? null : logs.length === 0 ? (
              <div className="p-8 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] text-center text-xs text-[var(--text-muted)]">
                Chưa có nhật ký đo khí độc nào cho vuông nuôi này. Hãy nhập kết quả kiểm tra test kit ở biểu mẫu phía trên!
              </div>
            ) : (
              <div className="space-y-2.5">
                {logs.map((log) => {
                  const isNh3High = log.nh3Value > 0.1;
                  const isNo2High = log.no2Value > 0.2;
                  const dateStr = log.testedAt
                    ? new Date(log.testedAt).toLocaleString("vi-VN")
                    : "Gần đây";

                  return (
                    <div
                      key={log.logId}
                      className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-subtle)] border border-cyan-500/30 text-[var(--brand-on-subtle)] font-bold text-xs">
                          KIT
                        </div>
                        <div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-white">
                              NH3: <strong className={isNh3High ? "text-rose-400 font-mono" : "text-emerald-400 font-mono"}>{log.nh3Value} mg/L</strong>
                            </span>
                            <span className="text-slate-500">|</span>
                            <span className="text-xs text-white">
                              NO2: <strong className={isNo2High ? "text-rose-400 font-mono" : "text-emerald-400 font-mono"}>{log.no2Value} mg/L</strong>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-1">
                            <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--brand-on-subtle)]/70">
                              <Calendar size={11} /> {dateStr}
                            </span>
                            {log.note && <span className="italic truncate max-w-xs">"{log.note}"</span>}
                          </div>
                        </div>
                      </div>

                      {canModify && (
                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => handleEditClick(log)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[var(--brand-on-subtle)] hover:bg-cyan-500/10 transition cursor-pointer"
                            title="Chỉnh sửa bản ghi"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(log)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                            title="Xóa bản ghi"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {totalPages > 1 && <div className="mt-3 flex items-center justify-end gap-2 text-xs text-[var(--text-muted)]">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border border-[var(--border-strong)] px-2 py-1 disabled:opacity-50">Trước</button>
              <span>Trang {page}/{totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="rounded border border-[var(--border-strong)] px-2 py-1 disabled:opacity-50">Sau</button>
            </div>}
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

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, logId: "", logTime: "" })}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa bản ghi đo"
        description={
          <span>
            Bạn có chắc chắn muốn xóa bản ghi đo lúc{" "}
            <strong className="text-white">{deleteConfirm.logTime}</strong>?
            Hành động này không thể hoàn tác.
          </span>
        }
        confirmText="Xóa bản ghi"
        cancelText="Hủy"
        variant="danger"
        loading={isDeleting}
      />

      {/* Success Notification Modal */}
      <SuccessModal
        isOpen={successModal.isOpen}
        onClose={() => setSuccessModal({ isOpen: false, title: "", message: "" })}
        title={successModal.title}
        message={successModal.message}
        confirmText="Đồng ý"
      />
    </div>
  );
};

export default ManualTestLogModal;
