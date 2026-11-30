import type { Pond } from "./Pond";

export type ShrimpBatchStatus = "ACTIVE" | "HARVESTED" | "FAILED";

export interface ShrimpBatch {
  batchId: string;
  pondId: string;
  stockingDate: string;
  initialQuantity: string | number;
  shrimpSpecies: string;
  expectedHarvestDate: string | null;
  status: ShrimpBatchStatus;
  createdAt: string;
  updatedAt: string;
  pond?: Pond;
}

export interface CreateCropPayload {
  pondId: string;
  stockingDate: string;
  initialQuantity: number;
  shrimpSpecies: string;
  expectedHarvestDate?: string;
}

export interface UpdateCropPayload {
  pondId?: string;
  stockingDate?: string;
  initialQuantity?: number;
  shrimpSpecies?: string;
  expectedHarvestDate?: string;
}

export interface HarvestLog {
  harvestLogId: string;
  batchId: string;
  harvestDate: string;
  harvestQuantity: string | number | null;
  harvestWeightKg: string | number;
  note: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateHarvestPayload {
  harvestDate: string;
  harvestQuantity?: number;
  harvestWeightKg: number;
  note?: string;
}

export interface HarvestSummary {
  batchId: string;
  totalWeightKg: number;
  harvestCount: number;
}

export interface CropDensity {
  initialDensity: number;
  currentEstimatedDensity: number | null;
  unit: string;
  pondAreaM2: number;
  calculatedAt: string;
  currentEstimateNote: string;
}

export interface FindCropsQuery {
  pondId?: string;
  farmId?: string;
  status?: ShrimpBatchStatus;
  page?: number;
  limit?: number;
}

export interface CropListResponse {
  data: ShrimpBatch[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
