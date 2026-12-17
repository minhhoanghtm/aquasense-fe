import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Title from "../../components/Title";
import PondDevices from "../../features/Ponds/components/PondDevices";
import { PondInfo } from "../../features/Ponds/components/PondInfo";
import PondList from "../../features/Ponds/components/PondList";
import PondFormModal from "../../features/Ponds/components/PondFormModal";
import ThresholdConfigModal from "../../features/Ponds/components/ThresholdConfigModal";
import ManualTestLogModal from "../../features/Ponds/components/ManualTestLogModal";
import AssignFarmerToPondModal from "../../features/Ponds/components/AssignFarmerToPondModal";
import ReportFaultModal from "../../features/Sensors_Devices/ReportFaultModal";
import { ConfirmModal } from "../../components/ConfirmModal";
import Dropdown, { type DropdownOption } from "../../components/Dropdown";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { usePonds, invalidatePondsCache } from "../../hooks/usePonds";
import { usePond } from "../../hooks/usePond";
import { useWaterQuality } from "../../hooks/useWaterQuality";
import { useTelemetryRealtime } from "../../hooks/useTelemetryRealtime";
import {
  createPond,
  updatePond,
  deletePond,
  type CreatePondPayload,
} from "../../services/pondApi";
import { getDevicesByPondId, reportDeviceFault } from "../../services/deviceApi";
import { invalidateDevicesCache } from "../../hooks/useDevices";
import { getFarms } from "../../services/farmApi";
import { getStaffList } from "../../services/staffApi";
import type { Farm } from "../../types/Farm";
import type { Devices } from "../../types/Devices";
import type { Pond, PondStatus } from "../../types/Pond";
import type { User } from "../../types/User";
import { CheckCircle2, AlertCircle, Search, Plus, Building2 } from "lucide-react";
import { getCurrentUser } from "../../services/authApi";
import { canManagePonds, canReportBrokenDevice } from "../../lib/rolePermissions";
import {
  getErrorMessage,
  isAbortError,
  isPondResourceRevocationError,
  isPondRevoked,
  reportRevokedPond,
  SELECTED_POND_STORAGE_KEY,
} from "../../services/pondAccessControl";
import { sortPondsByPriority } from "../../utils/pondPriority";

export const Monitoring = () => {
  useDocumentTitle("Quản lý vuông nuôi");
  const currentUser = getCurrentUser();
  const canManage = canManagePonds(currentUser?.role);
  const canReportFault = canReportBrokenDevice(currentUser?.role);
  const [searchParams, setSearchParams] = useSearchParams();
  const farmIdFromUrl = canManage ? (searchParams.get("farmId") || "") : "";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PondStatus | "">("");
  const [farmFilter, setFarmFilter] = useState<string>(() => farmIdFromUrl);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [staffList, setStaffList] = useState<User[]>([]);

  useEffect(() => {
    setFarmFilter(farmIdFromUrl);
    setPage(1);
  }, [farmIdFromUrl]);

  useEffect(() => {
    if (!canManage) return;
    getFarms({ limit: 100 })
      .then((res) => {
        setFarms(res.data || []);
      })
      .catch((err) => {
        console.error("Lỗi tải danh sách trại nuôi:", err);
      });
    getStaffList({ limit: 100 })
      .then((res) => {
        setStaffList(res.data || []);
      })
      .catch((err) => {
        console.error("Lỗi tải danh sách nhân sự:", err);
      });
  }, [canManage]);

  const farmOptions: DropdownOption[] = useMemo(
    () => [
      {
        label: `Tất cả trại nuôi ${farms.length > 0 ? `(${farms.length})` : ""}`,
        value: "",
      },
      ...farms.map((f) => ({
        label: f.farmName,
        value: f.farmId,
        badge: f.pondCount !== undefined ? `${f.pondCount} ao` : undefined,
        description: f.address || undefined,
      })),
    ],
    [farms]
  );

  const statusOptions: DropdownOption[] = useMemo(
    () => [
      { label: "Tất cả trạng thái", value: "" },
      { label: "Đang nuôi", value: "ACTIVE" },
      { label: "Đã thu hoạch", value: "HARVESTED" },
      { label: "Ao trống", value: "EMPTY" },
    ],
    []
  );

  const PAGE_SIZE = 10;
  const {
    ponds,
    infoPond,
    allAlerts,
    refetch,
    loading: pondsLoading,
    error: pondsError,
  } = usePonds({
    allPages: true,
    includeDevices: true,
    search,
    status: statusFilter || undefined,
    farmId: farmFilter || undefined,
  });

  const sortedPonds = useMemo(
    () => sortPondsByPriority(ponds, infoPond, allAlerts),
    [ponds, infoPond, allAlerts],
  );
  const totalPages = Math.max(1, Math.ceil(sortedPonds.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const pagedPonds = useMemo(
    () => sortedPonds.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE),
    [sortedPonds, effectivePage],
  );
  const pagination = useMemo(
    () => ({
      page: effectivePage,
      totalPages,
      total: sortedPonds.length,
      limit: PAGE_SIZE,
    }),
    [effectivePage, totalPages, sortedPonds.length],
  );
  const [selectedPondId, setSelectedPondId] = useState<string>("");
  const [pondDevices, setPondDevices] = useState<Devices[]>([]);
  const [pondDevicesError, setPondDevicesError] = useState<string | null>(null);

  // Modals state
  const [isPondFormOpen, setIsPondFormOpen] = useState(false);
  const [editingPond, setEditingPond] = useState<Pond | null>(null);

  const [isThresholdModalOpen, setIsThresholdModalOpen] = useState(false);
  const [selectedPondForThreshold, setSelectedPondForThreshold] = useState<Pond | null>(null);

  const [isManualLogModalOpen, setIsManualLogModalOpen] = useState(false);
  const [selectedPondForLog, setSelectedPondForLog] = useState<Pond | null>(null);

  const [isAssignFarmerOpen, setIsAssignFarmerOpen] = useState(false);
  const [selectedPondForAssign, setSelectedPondForAssign] = useState<Pond | null>(null);
  const [faultDevice, setFaultDevice] = useState<Devices | null>(null);
  const [isFaultModalOpen, setIsFaultModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    pond: Pond | null;
    loading: boolean;
  }>({ isOpen: false, pond: null, loading: false });

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const showToast = useCallback((text: string, type: "success" | "error" | "info" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  useEffect(() => {
    if (pondsLoading) return;
    const validPonds = sortedPonds.filter((p) => !isPondRevoked(p.id || p.pondId));
    if (validPonds.length === 0) {
      setSelectedPondId("");
      return;
    }
    if (!selectedPondId || isPondRevoked(selectedPondId) || !validPonds.some((p) => (p.id || p.pondId) === selectedPondId)) {
      const savedPondId =
        !search && !statusFilter && !farmFilter
          ? localStorage.getItem(SELECTED_POND_STORAGE_KEY)
          : null;
      const validPagePonds = pagedPonds.filter((p) => !isPondRevoked(p.id || p.pondId));
      const matchedOnPage = savedPondId
        ? validPagePonds.find((p) => (p.id || p.pondId) === savedPondId)
        : undefined;
      const preferred = matchedOnPage || validPonds[0];
      setSelectedPondId(preferred.id || preferred.pondId || "");
    }
  }, [sortedPonds, pagedPonds, selectedPondId, pondsLoading, search, statusFilter, farmFilter]);

  const { pond, device, loading: pondLoading, error: pondError } = usePond(selectedPondId);
  const { waterQuality, loading: waterQualityLoading, error: waterQualityError } = useWaterQuality(selectedPondId);
  const selectedPondDeviceIds = useMemo(
    () => pondDevices.map((d) => d.deviceId || d.id).filter((id): id is string => Boolean(id)),
    [pondDevices],
  );
  useTelemetryRealtime(selectedPondId, selectedPondDeviceIds);

  useEffect(() => {
    let cancelled = false;
    let activeController: AbortController | null = null;

    const loadPondDevices = async ({ silent = false }: { silent?: boolean } = {}) => {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      if (!silent) {
        setPondDevices([]);
        setPondDevicesError(null);
      }

      if (!selectedPondId || isPondRevoked(selectedPondId)) {
        return;
      }

      try {
        const devices = await getDevicesByPondId(selectedPondId, { signal: controller.signal });

        if (!cancelled && !controller.signal.aborted && !isPondRevoked(selectedPondId)) {
          setPondDevicesError(null);
          setPondDevices(devices);
        }
      } catch (error) {
        if (isAbortError(error) || controller.signal.aborted) return;
        if (!cancelled) {
          setPondDevices([]);
          const message = getErrorMessage(error, `Không thể tải thiết bị cho mã ao ${selectedPondId}.`);
          setPondDevicesError(message);
          if (isPondResourceRevocationError(error, "http")) {
            reportRevokedPond(selectedPondId, message);
          }
        }
      }
    };

    void loadPondDevices();

    const handleDevicesUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ pondId?: string }>).detail;
      if (detail?.pondId && detail.pondId !== selectedPondId) return;
      void loadPondDevices({ silent: true });
    };

    const handleRevoked = (event: Event) => {
      const revokedId = (event as CustomEvent<{ pondId?: string; message?: string }>).detail?.pondId;
      if (revokedId !== selectedPondId) return;
      activeController?.abort();
      setPondDevices([]);
      setPondDevicesError("Bạn không được phân công cho ao nuôi này!");
    };

    window.addEventListener("devices-updated", handleDevicesUpdated);
    window.addEventListener("pond-access-revoked", handleRevoked);

    return () => {
      cancelled = true;
      activeController?.abort();
      window.removeEventListener("devices-updated", handleDevicesUpdated);
      window.removeEventListener("pond-access-revoked", handleRevoked);
    };
  }, [selectedPondId]);

  // Handlers
  const handleAddNewPond = useCallback(() => {
    setEditingPond(null);
    setIsPondFormOpen(true);
  }, []);

  const handleEditPond = useCallback((p: Pond) => {
    setEditingPond(p);
    setIsPondFormOpen(true);
  }, []);

  const handleOpenThresholds = useCallback((p: Pond) => {
    setSelectedPondForThreshold(p);
    setIsThresholdModalOpen(true);
  }, []);

  const handleOpenManualLogs = useCallback((p: Pond) => {
    setSelectedPondForLog(p);
    setIsManualLogModalOpen(true);
  }, []);

  const handleOpenAssignFarmer = useCallback((p: Pond) => {
    setSelectedPondForAssign(p);
    setIsAssignFarmerOpen(true);
  }, []);

  const handleOpenReportFault = useCallback((dev: Devices) => {
    setFaultDevice(dev);
    setIsFaultModalOpen(true);
  }, []);

  const handleSubmitReportFault = useCallback(async (deviceId: string, reason: string) => {
    const updated = await reportDeviceFault(deviceId, reason);
    setPondDevices((prev) =>
      prev.map((d) => ((d.deviceId || d.id) === deviceId ? { ...d, ...updated, status: "MAINTENANCE" } : d))
    );
    invalidateDevicesCache();
    showToast("Đã gửi báo cáo thiết bị hỏng và chuyển sang trạng thái Bảo trì!", "success");
  }, [showToast]);

  const handleDeletePond = useCallback((p: Pond) => {
    const pondId = p.pondId || p.id;
    if (!pondId) {
      showToast("Không xác định được ao nuôi cần xóa.", "error");
      return;
    }
    setDeleteConfirm({ isOpen: true, pond: p, loading: false });
  }, [showToast]);

  const handleConfirmDeletePond = useCallback(async () => {
    const p = deleteConfirm.pond;
    const pondId = p?.pondId || p?.id;
    if (!p || !pondId) return;
    setDeleteConfirm((prev) => ({ ...prev, loading: true }));
    try {
      await deletePond(pondId);
      showToast(`Đã xóa vuông nuôi "${p.name || p.pondName}" thành công!`, "success");
      setDeleteConfirm({ isOpen: false, pond: null, loading: false });
      invalidatePondsCache();
      refetch();
    } catch (err: any) {
      showToast(err.message || "Không thể xóa ao nuôi", "error");
      setDeleteConfirm((prev) => ({ ...prev, loading: false }));
    }
  }, [deleteConfirm.pond, refetch, showToast]);

  const handleSavePond = async (data: CreatePondPayload) => {
    if (editingPond) {
      const pondId = editingPond.pondId || editingPond.id;
      if (!pondId) {
        showToast("Không xác định được ao nuôi cần cập nhật.", "error");
        return;
      }
      await updatePond(pondId, data);
      showToast(`Đã cập nhật vuông nuôi "${data.pondName}"!`, "success");
    } else {
      const created = await createPond(data);
      showToast(`Đã tạo vuông nuôi mới "${data.pondName}"!`, "success");
      if (created.id) {
        setSelectedPondId(created.id);
      }
    }
    invalidatePondsCache();
    refetch();
  };

  return (
    <div className="w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-4 sm:gap-5 relative text-left">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-20 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-xs sm:text-sm font-semibold animate-slideDown backdrop-blur-md ${
            toastMessage.type === "success"
              ? "bg-[var(--success-subtle)] text-[var(--success-on-subtle)] border-emerald-500/50"
              : toastMessage.type === "error"
              ? "bg-[var(--danger-subtle)] text-[var(--danger-on-subtle)] border-rose-500/50"
              : "bg-[var(--brand-subtle)] text-[var(--brand-on-subtle)] border-cyan-500/50"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-rose-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      <div>
        <Title
          title="Quản lý vuông nuôi"
          description="Hệ thống giám sát chất lượng nước vuông nuôi tôm sử dụng IoT và AI"
          pond={pond}
          device={device}
        />
      </div>

      {/* Toolbar: Search, Status filter, Add button */}
      <div className="relative z-20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] shadow-sm">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:flex-1 sm:flex-wrap min-w-0">
          {/* Search box with icon */}
          <div className="flex h-10 w-full sm:w-auto sm:flex-1 sm:max-w-xs shrink-0 items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-bg-dark)] px-3 text-xs text-[var(--text-primary)] hover:border-cyan-500 focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent)]/40 transition-colors">
            <Search size={15} className="shrink-0 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Tìm kiếm vuông nuôi..."
              aria-label="Tìm tên ao"
              className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none border-none focus:outline-none focus:ring-0 placeholder:text-[var(--text-muted)]"
            />
          </div>

          {/* Farm filter dropdown - Chỉ dành cho Admin / Manager */}
          {canManage && (
            <div className="w-full sm:w-56">
              <Dropdown
                value={farmFilter}
                options={farmOptions}
                onChange={(val) => {
                  setFarmFilter(val);
                  setPage(1);
                  const next = new URLSearchParams(searchParams);
                  if (val) {
                    next.set("farmId", val);
                  } else {
                    next.delete("farmId");
                  }
                  setSearchParams(next, { replace: true });
                }}
                icon={<Building2 size={14} className="text-cyan-400" />}
                placeholder="Lọc theo trại nuôi"
                searchPlaceholder="Tìm kiếm trại nuôi..."
              />
            </div>
          )}

          {/* Status filter dropdown */}
          <div className="w-full sm:w-44">
            <Dropdown
              value={statusFilter}
              options={statusOptions}
              onChange={(val) => {
                setStatusFilter(val as PondStatus | "");
                setPage(1);
              }}
              placeholder="Tất cả trạng thái"
              searchPlaceholder="Tìm trạng thái..."
            />
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={handleAddNewPond}
            className="flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[var(--accent)] text-[var(--text-on-accent)] text-xs font-bold hover:brightness-110 shadow-md shadow-[var(--accent)]/20 transition cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} />
            <span>Thêm vuông nuôi</span>
          </button>
        )}
      </div>

      {pondsLoading && ponds.length === 0 ? (
        <div className="dashboard-card p-6 text-sm text-[var(--text-muted)] text-center">
          Đang tải danh sách vuông nuôi...
        </div>
      ) : pondsError ? (
        <div role="alert" className="dashboard-card border-rose-900/50 p-6 text-sm text-[var(--danger-on-subtle)] text-center">
          Không thể tải danh sách vuông nuôi: {pondsError}
        </div>
      ) : ponds.length === 0 ? (
        <div className="dashboard-card p-6 text-sm text-[var(--text-muted)] text-center">
          {search || statusFilter || farmFilter ? "Không tìm thấy vuông nuôi phù hợp bộ lọc." : "Bạn chưa được cấp quyền truy cập vuông nuôi nào."}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch min-w-0">
            {/* Cột trái: Danh sách vuông luôn co giãn bằng chiều cao cột phải trên desktop */}
            <div className="lg:col-span-4 min-w-0 flex flex-col lg:relative">
              <div className="w-full lg:absolute lg:inset-0 flex flex-col">
                <PondList
                  ponds={pagedPonds}
                  infoPond={infoPond}
                  selectedId={selectedPondId}
                  loading={pondsLoading}
                  onSelect={(id) => {
                    setSelectedPondId(id);
                    if (id && !isPondRevoked(id)) {
                      localStorage.setItem(SELECTED_POND_STORAGE_KEY, id);
                    }
                  }}
                  pagination={pagination}
                  onPageChange={setPage}
                  showAssignmentInfo={canManage}
                  staffList={staffList}
                  onAssignFarmer={canManage ? handleOpenAssignFarmer : undefined}
                />
              </div>
            </div>

            {/* Cột phải: Thông số chi tiết, Thiết bị kết nối & Thao tác */}
            <div className="lg:col-span-8 min-w-0 flex flex-col gap-4 sm:gap-5">
              <PondInfo
                pond={pond}
                sensorReadings={pondError || waterQualityError ? [] : waterQuality?.sensorReadings}
                thresholds={pondError || waterQualityError ? [] : waterQuality?.thresholds}
                loadingSensors={waterQualityLoading || pondLoading}
                onEditPond={canManage ? handleEditPond : undefined}
                onOpenThresholds={handleOpenThresholds}
                onOpenManualLogs={handleOpenManualLogs}
                onDeletePond={canManage ? handleDeletePond : undefined}
                showAssignmentInfo={canManage}
                staffList={staffList}
                onAssignFarmer={canManage ? handleOpenAssignFarmer : undefined}
              />
              {pondDevicesError ? (
                <div role="alert" className="rounded-2xl border border-rose-500/40 bg-[var(--danger-subtle)] p-4 text-xs text-[var(--danger-on-subtle)]">
                  {pondDevicesError}
                </div>
              ) : (
                <PondDevices
                  devices={pondDevices}
                  onReportFault={canReportFault ? handleOpenReportFault : undefined}
                />
              )}
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      <PondFormModal
        isOpen={isPondFormOpen}
        onClose={() => setIsPondFormOpen(false)}
        onSubmit={handleSavePond}
        initialData={editingPond}
        farms={farms}
      />

      <ThresholdConfigModal
        isOpen={isThresholdModalOpen}
        onClose={() => setIsThresholdModalOpen(false)}
        pond={selectedPondForThreshold}
      />

      <ManualTestLogModal
        isOpen={isManualLogModalOpen}
        onClose={() => setIsManualLogModalOpen(false)}
        pond={selectedPondForLog}
      />

      {canManage && (
        <AssignFarmerToPondModal
          isOpen={isAssignFarmerOpen}
          onClose={() => {
            setIsAssignFarmerOpen(false);
            setSelectedPondForAssign(null);
          }}
          pond={selectedPondForAssign}
          staffList={staffList}
          onSuccess={async () => {
            showToast(
              `Đã cập nhật phân công Farmer cho vuông "${
                selectedPondForAssign?.pondName || selectedPondForAssign?.name || ""
              }" thành công!`,
              "success"
            );
            refetch();
          }}
        />
      )}

      <ReportFaultModal
        isOpen={isFaultModalOpen}
        onClose={() => {
          setIsFaultModalOpen(false);
          setFaultDevice(null);
        }}
        device={faultDevice}
        onSubmit={handleSubmitReportFault}
      />

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, pond: null, loading: false })}
        onConfirm={handleConfirmDeletePond}
        title="Xác nhận xóa vuông nuôi"
        description={`Bạn có chắc chắn muốn xóa vuông nuôi "${deleteConfirm.pond?.name || deleteConfirm.pond?.pondName || ""}"? Hành động này không thể hoàn tác.`}
        confirmText="Xóa vuông nuôi"
        variant="danger"
        loading={deleteConfirm.loading}
      />
    </div>
  );
};

export default Monitoring;
