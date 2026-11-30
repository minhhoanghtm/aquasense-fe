import { api } from "./api";
import type {
  ShrimpBatch,
  CreateCropPayload,
  UpdateCropPayload,
  ShrimpBatchStatus,
  HarvestLog,
  CreateHarvestPayload,
  HarvestSummary,
  CropDensity,
  FindCropsQuery,
  CropListResponse,
} from "../types/Crop";

/**
 * Lấy danh sách các vụ nuôi (có phân trang & lọc theo ao, trại, trạng thái)
 * GET /crops
 */
export const getCrops = async (query?: FindCropsQuery): Promise<CropListResponse> => {
  const params = new URLSearchParams();
  if (query?.page) params.append("page", String(query.page));
  if (query?.limit) params.append("limit", String(query.limit));
  if (query?.pondId) params.append("pondId", query.pondId);
  if (query?.farmId) params.append("farmId", query.farmId);
  if (query?.status) params.append("status", query.status);

  const qs = params.toString();
  const url = qs ? `/crops?${qs}` : "/crops";

  const res = await api<any>(url);
  if (res && Array.isArray(res.data)) {
    return {
      data: res.data,
      total: Number(res.total ?? res.data.length),
      page: Number(res.page ?? 1),
      limit: Number(res.limit ?? (query?.limit || 10)),
      totalPages: Number(res.totalPages ?? Math.ceil((res.total ?? res.data.length) / (query?.limit || 10))),
    };
  }
  if (Array.isArray(res)) {
    return {
      data: res,
      total: res.length,
      page: 1,
      limit: res.length,
      totalPages: 1,
    };
  }
  return {
    data: [],
    total: 0,
    page: 1,
    limit: query?.limit || 10,
    totalPages: 1,
  };
};

/**
 * Lấy danh sách vụ nuôi theo ao
 * GET /ponds/:pondId/crops
 */
export const getPondCrops = async (pondId: string): Promise<ShrimpBatch[]> => {
  const res = await api<any>(`/ponds/${pondId}/crops`);
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
};

/**
 * Lấy chi tiết vụ nuôi
 * GET /crops/:batchId
 */
export const getCropById = async (batchId: string): Promise<ShrimpBatch> => {
  return api<ShrimpBatch>(`/crops/${batchId}`);
};

/**
 * Tạo mới vụ nuôi (Manager)
 * POST /crops
 */
export const createCrop = async (payload: CreateCropPayload): Promise<ShrimpBatch> => {
  return api<ShrimpBatch>("/crops", {
    method: "POST",
    body: JSON.stringify(payload),
  });
};

/**
 * Cập nhật thông tin vụ nuôi đang hoạt động (Manager)
 * PATCH /crops/:batchId
 */
export const updateCrop = async (
  batchId: string,
  payload: UpdateCropPayload
): Promise<ShrimpBatch> => {
  return api<ShrimpBatch>(`/crops/${batchId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
};

/**
 * Đổi trạng thái vụ nuôi (ACTIVE -> HARVESTED hoặc FAILED) (Manager)
 * PATCH /crops/:batchId/status
 */
export const updateCropStatus = async (
  batchId: string,
  status: ShrimpBatchStatus
): Promise<ShrimpBatch> => {
  return api<ShrimpBatch>(`/crops/${batchId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
};

/**
 * Xóa vụ nuôi nếu chưa có nhật ký thu hoạch (Manager)
 * DELETE /crops/:batchId
 */
export const deleteCrop = async (batchId: string): Promise<{ message: string }> => {
  return api<{ message: string }>(`/crops/${batchId}`, {
    method: "DELETE",
  });
};

/**
 * Lấy thông tin mật độ nuôi
 * GET /crops/:batchId/density
 */
export const getCropDensity = async (batchId: string): Promise<CropDensity> => {
  return api<CropDensity>(`/crops/${batchId}/density`);
};

/**
 * Lấy danh sách các đợt thu hoạch của vụ nuôi
 * GET /crops/:batchId/harvests
 */
export const getCropHarvests = async (batchId: string): Promise<HarvestLog[]> => {
  const res = await api<any>(`/crops/${batchId}/harvests`);
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
};

/**
 * Lấy tổng kết thu hoạch của vụ nuôi
 * GET /crops/:batchId/harvest-summary
 */
export const getCropHarvestSummary = async (batchId: string): Promise<HarvestSummary> => {
  return api<HarvestSummary>(`/crops/${batchId}/harvest-summary`);
};

/**
 * Ghi nhận đợt thu hoạch mới
 * POST /crops/:batchId/harvests
 */
export const createHarvest = async (
  batchId: string,
  payload: CreateHarvestPayload
): Promise<HarvestLog> => {
  const body: any = {
    harvestDate: payload.harvestDate,
    harvestWeightKg: payload.harvestWeightKg,
  };
  if (payload.harvestQuantity) body.harvestQuantity = payload.harvestQuantity;
  if (payload.note) body.note = payload.note;

  return api<HarvestLog>(`/crops/${batchId}/harvests`, {
    method: "POST",
    body: JSON.stringify(body),
  });
};
