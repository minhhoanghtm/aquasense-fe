import { useState, useEffect, useCallback, useMemo } from "react";
import Title from "../../components/Title";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { Pagination } from "../../components/Pagination";
import { ConfirmModal } from "../../components/ConfirmModal";
import {
  getCrops,
  createCrop,
  updateCrop,
  updateCropStatus,
  deleteCrop,
} from "../../services/cropApi";
import { usePonds } from "../../hooks/usePonds";
import { getCurrentUser } from "../../services/authApi";
import type { ShrimpBatch, ShrimpBatchStatus, CreateCropPayload, UpdateCropPayload } from "../../types/Crop";
import { CropFormModal } from "../../features/Crops/components/CropFormModal";
import { CropStatusModal } from "../../features/Crops/components/CropStatusModal";
import { CropDetailModal } from "../../features/Crops/components/CropDetailModal";
import { formatVietnamDate } from "../../utils/date";
import Dropdown, { type DropdownOption } from "../../components/Dropdown";
import {
  Sprout,
  Plus,
  RefreshCw,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Layers,
  Scale,
  Clock,
} from "lucide-react";

export default function CropsManagementPage() {
  useDocumentTitle("Vụ nuôi & Thu hoạch");

  const currentUser = getCurrentUser();
  const role = currentUser?.role?.toUpperCase();
  const isManager = role === "MANAGER";
  const isAdmin = role === "ADMIN";
  const canManageCrops = isManager || isAdmin;

  const { ponds } = usePonds();

  const [crops, setCrops] = useState<ShrimpBatch[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedPondId, setSelectedPondId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<ShrimpBatchStatus | "ALL">("ALL");

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCrop, setEditingCrop] = useState<ShrimpBatch | null>(null);

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [selectedCropForStatus, setSelectedCropForStatus] = useState<ShrimpBatch | null>(null);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedCropForDetail, setSelectedCropForDetail] = useState<ShrimpBatch | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    crop: ShrimpBatch | null;
    loading: boolean;
  }>({
    isOpen: false,
    crop: null,
    loading: false,
  });

  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const pondOptions: DropdownOption[] = useMemo(() => {
    const list = ponds.map((p) => {
      const pId = p.pondId || p.id || "";
      return {
        label: p.name || p.pondName || `Vuông ${pId}`,
        value: pId,
      };
    });
    return [{ label: "Tất cả vuông nuôi", value: "ALL" }, ...list];
  }, [ponds]);

  const fetchCropsList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getCrops({
        page,
        limit: pageSize,
        pondId: selectedPondId === "ALL" ? undefined : selectedPondId,
        status: statusFilter === "ALL" ? undefined : statusFilter,
      });
      setCrops(res.data);
      setTotal(res.total);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err: any) {
      console.error("Lỗi khi tải danh sách vụ nuôi:", err);
      setError(err.message || "Không thể tải danh sách vụ nuôi.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, selectedPondId, statusFilter]);

  useEffect(() => {
    fetchCropsList();
  }, [fetchCropsList]);

  // Statistics
  const stats = useMemo(() => {
    const active = crops.filter((c) => c.status === "ACTIVE").length;
    const harvested = crops.filter((c) => c.status === "HARVESTED").length;
    const failed = crops.filter((c) => c.status === "FAILED").length;
    return {
      active,
      harvested,
      failed,
      totalInView: crops.length,
    };
  }, [crops]);

  const calculateDoc = (stockingDateStr: string) => {
    try {
      const start = new Date(stockingDateStr).getTime();
      const now = new Date().getTime();
      const days = Math.floor((now - start) / (1000 * 60 * 60 * 24));
      return Math.max(0, days);
    } catch {
      return 0;
    }
  };

  // Create or Update
  const handleFormSubmit = async (payload: CreateCropPayload | UpdateCropPayload) => {
    if (editingCrop) {
      await updateCrop(editingCrop.batchId, payload as UpdateCropPayload);
      showToast("Cập nhật thông tin vụ nuôi thành công!");
    } else {
      await createCrop(payload as CreateCropPayload);
      showToast("Tạo vụ nuôi mới thành công!");
    }
    setIsFormOpen(false);
    setEditingCrop(null);
    await fetchCropsList();
  };

  // Change Status
  const handleStatusChange = async (newStatus: ShrimpBatchStatus) => {
    if (!selectedCropForStatus) return;
    await updateCropStatus(selectedCropForStatus.batchId, newStatus);
    showToast(`Đã chuyển trạng thái vụ nuôi sang ${newStatus}!`);
    setIsStatusModalOpen(false);
    setSelectedCropForStatus(null);
    await fetchCropsList();
  };

  // Delete
  const handleConfirmDelete = async () => {
    if (!deleteConfirm.crop) return;
    setDeleteConfirm((prev) => ({ ...prev, loading: true }));
    try {
      await deleteCrop(deleteConfirm.crop.batchId);
      showToast("Đã xóa vụ nuôi thành công!");
      setDeleteConfirm({ isOpen: false, crop: null, loading: false });
      await fetchCropsList();
    } catch (err: any) {
      showToast(err.message || "Không thể xóa vụ nuôi!", "error");
      setDeleteConfirm((prev) => ({ ...prev, loading: false }));
    }
  };

  const getStatusBadge = (status: ShrimpBatchStatus) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-400/50 text-[var(--success-on-subtle)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Đang nuôi</span>
          </span>
        );
      case "HARVESTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 border border-amber-400/50 text-[var(--warning-on-subtle)]">
            <CheckCircle2 size={12} className="text-[var(--warning-on-subtle)]" />
            <span>Đã thu hoạch</span>
          </span>
        );
      case "FAILED":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 border border-rose-400/50 text-[var(--danger-on-subtle)]">
            <XCircle size={12} className="text-[var(--danger-on-subtle)]" />
            <span>Thất bại</span>
          </span>
        );
    }
  };

  return (
    <div className="w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-6 text-left relative animate-fadeIn pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-6 right-6 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold shadow-2xl backdrop-blur-xl animate-slideIn ${
            toastMessage.type === "success"
              ? "bg-[var(--surface)] text-[var(--success-on-subtle)] border-emerald-500/40"
              : "bg-[var(--surface)] text-[var(--danger-on-subtle)] border-rose-500/40"
          }`}
        >
          {toastMessage.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Title
          title="Vụ nuôi & Thu hoạch"
          description="Quản lý chu kỳ nuôi tôm, con giống, mật độ thả nuôi và ghi nhận nhật ký sản lượng thu hoạch"
          pond={null}
        />

        {canManageCrops && (
          <button
            type="button"
            onClick={() => {
              setEditingCrop(null);
              setIsFormOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-400 to-teal-500 text-[#041920] text-xs sm:text-sm font-bold shadow-lg shadow-teal-500/20 hover:brightness-110 transition cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} />
            <span>Tạo vụ nuôi mới</span>
          </button>
        )}
      </div>

      {/* KPI Stats Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-[var(--brand-on-subtle)]">
            <Sprout size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Tổng số vụ nuôi</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">{total}</div>
          </div>
        </div>

        {/* Active */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <Clock size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Vụ đang nuôi</div>
            <div className="text-xl font-bold font-mono text-[var(--success-on-subtle)] mt-0.5">{stats.active}</div>
          </div>
        </div>

        {/* Harvested */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <Scale size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Đã thu hoạch</div>
            <div className="text-xl font-bold font-mono text-[var(--warning-on-subtle)] mt-0.5">{stats.harvested}</div>
          </div>
        </div>

        {/* Failed */}
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
            <XCircle size={20} />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] font-medium">Vụ thất bại</div>
            <div className="text-xl font-bold font-mono text-[var(--danger-on-subtle)] mt-0.5">{stats.failed}</div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
          {/* Pond select */}
          <div className="w-56">
            <Dropdown
              value={selectedPondId}
              options={pondOptions}
              onChange={(val) => {
                setSelectedPondId(val);
                setPage(1);
              }}
              icon={<Layers size={14} className="text-cyan-400" />}
              placeholder="Chọn vuông nuôi"
            />
          </div>

          {/* Status buttons */}
          <div className="flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] p-0.5 text-xs">
            {(
              [
                { label: "Tất cả", value: "ALL" },
                { label: "Đang nuôi", value: "ACTIVE" },
                { label: "Đã thu hoạch", value: "HARVESTED" },
                { label: "Thất bại", value: "FAILED" },
              ] as const
            ).map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => {
                  setStatusFilter(st.value);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  statusFilter === st.value
                    ? "bg-teal-500/20 text-teal-300 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchCropsList()}
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-[var(--brand-on-subtle)] border border-cyan-500/30 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Main Table */}
      <div className="w-full rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] overflow-hidden shadow-lg">
        {loading ? (
          <div className="py-20 text-center text-xs text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
            <RefreshCw size={24} className="animate-spin text-teal-400" />
            <span>Đang tải danh sách vụ nuôi...</span>
          </div>
        ) : error ? (
          <div className="py-14 text-center text-xs text-rose-400">
            Lỗi khi tải vụ nuôi: {error}
          </div>
        ) : crops.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--text-muted)]">
            Không tìm thấy vụ nuôi nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--divider)] bg-[var(--panel-bg-dark)]/80 text-[var(--text-muted)] uppercase text-[11px] tracking-wider font-semibold">
                  <th className="py-3.5 px-3 text-center w-12">STT</th>
                  <th className="py-3.5 px-4">Vuông nuôi</th>
                  <th className="py-3.5 px-4">Loài tôm nuôi</th>
                  <th className="py-3.5 px-4">Số lượng giống</th>
                  <th className="py-3.5 px-4">Ngày thả (DOC)</th>
                  <th className="py-3.5 px-4">Dự kiến thu hoạch</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider)]">
                {crops.map((crop, index) => {
                  const doc = calculateDoc(crop.stockingDate);
                  const pondName = crop.pond?.name || crop.pond?.pondName || `Vuông nuôi · ${crop.pondId.slice(0, 8)}`;

                  return (
                    <tr key={crop.batchId} className="hover:bg-white/[0.02] transition-colors">
                      {/* STT */}
                      <td className="py-4 px-3 text-center font-medium text-slate-400">
                        {(page - 1) * pageSize + index + 1}
                      </td>

                      {/* Vuông nuôi */}
                      <td className="py-4 px-4 font-bold text-white whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Layers size={15} className="text-cyan-400 shrink-0" />
                          <span>{pondName}</span>
                        </div>
                      </td>

                      {/* Loài tôm */}
                      <td className="py-4 px-4 text-[var(--text-heading)]">
                        <div className="font-semibold text-xs sm:text-sm text-teal-300">
                          {crop.shrimpSpecies}
                        </div>
                      </td>

                      {/* Số lượng */}
                      <td className="py-4 px-4 font-mono font-bold text-white whitespace-nowrap">
                        {Number(crop.initialQuantity).toLocaleString()} <span className="text-xs text-slate-400 font-normal">con</span>
                      </td>

                      {/* Ngày thả (DOC) */}
                      <td className="py-4 px-4 font-mono text-xs whitespace-nowrap">
                        <div className="text-white">{formatVietnamDate(crop.stockingDate)}</div>
                        <div
                          className={`text-[11px] font-semibold mt-0.5 ${
                            crop.status === "ACTIVE"
                              ? "text-emerald-400"
                              : crop.status === "HARVESTED"
                                ? "text-[var(--warning-on-subtle)]/90"
                                : "text-rose-400"
                          }`}
                        >
                          {crop.status === "ACTIVE" ? `Đã nuôi ${doc} ngày` : `Chu kỳ kết thúc`}
                        </div>
                      </td>

                      {/* Dự kiến thu hoạch */}
                      <td className="py-4 px-4 font-mono text-xs text-[var(--text-body)] whitespace-nowrap">
                        {crop.expectedHarvestDate ? formatVietnamDate(crop.expectedHarvestDate) : "--"}
                      </td>

                      {/* Trạng thái */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStatusBadge(crop.status)}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {/* Xem chi tiết & thu hoạch */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCropForDetail(crop);
                              setIsDetailOpen(true);
                            }}
                            className="inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-[var(--brand-on-subtle)] border border-cyan-500/30 text-xs font-semibold transition cursor-pointer"
                            title="Xem chi tiết & nhật ký thu hoạch"
                            aria-label="Xem chi tiết vụ nuôi"
                          >
                            <Eye size={13} />
                            <span>Chi tiết</span>
                          </button>

                          {/* Đổi trạng thái (Manager/Admin, khi vụ ACTIVE) */}
                          {canManageCrops && crop.status === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCropForStatus(crop);
                                setIsStatusModalOpen(true);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-[var(--success-on-subtle)] hover:bg-emerald-500/20 transition cursor-pointer"
                              title="Thu hoạch / Đổi trạng thái vụ nuôi"
                              aria-label="Đổi trạng thái vụ nuôi"
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          )}

                          {/* Sửa thông tin vụ nuôi (Manager/Admin, khi vụ ACTIVE) */}
                          {canManageCrops && crop.status === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCrop(crop);
                                setIsFormOpen(true);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 transition cursor-pointer"
                              title="Chỉnh sửa vụ nuôi"
                              aria-label="Chỉnh sửa vụ nuôi"
                            >
                              <Edit2 size={14} />
                            </button>
                          )}

                          {/* Xóa vụ nuôi (Manager/Admin) */}
                          {canManageCrops && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteConfirm({
                                  isOpen: true,
                                  crop,
                                  loading: false,
                                });
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-[var(--danger-on-subtle)] hover:bg-rose-500/20 transition cursor-pointer"
                              title="Xóa vụ nuôi"
                              aria-label="Xóa vụ nuôi"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="p-4 border-t border-[var(--divider)]">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={total}
            onPageChange={setPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
            pageSizeOptions={[5, 10, 20, 50]}
            itemLabel="vụ nuôi"
          />
        </div>
      </div>

      {/* Modal Tạo/Sửa vụ nuôi */}
      <CropFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingCrop(null);
        }}
        onSubmit={handleFormSubmit}
        initialData={editingCrop}
        ponds={ponds}
      />

      {/* Modal Đổi trạng thái vụ nuôi */}
      <CropStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => {
          setIsStatusModalOpen(false);
          setSelectedCropForStatus(null);
        }}
        crop={selectedCropForStatus}
        onConfirm={handleStatusChange}
      />

      {/* Modal Chi tiết & Thu hoạch */}
      <CropDetailModal
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedCropForDetail(null);
        }}
        crop={selectedCropForDetail}
        canRecordHarvest={canManageCrops || role === "FARMER"}
      />

      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, crop: null, loading: false })}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa vụ nuôi"
        description={
          <div>
            Bạn có chắc chắn muốn xóa vụ nuôi{" "}
            <strong className="text-white">{deleteConfirm.crop?.shrimpSpecies}</strong> không?
            <p className="mt-2 text-[var(--danger-on-subtle)] text-xs">
              Lưu ý: Nếu vụ nuôi đã có các đợt thu hoạch được ghi nhận, máy chủ sẽ từ chối xóa để đảm bảo toàn vẹn dữ liệu.
            </p>
          </div>
        }
        confirmText="Xóa vụ nuôi"
        cancelText="Hủy bỏ"
        variant="danger"
        loading={deleteConfirm.loading}
      />
    </div>
  );
}
