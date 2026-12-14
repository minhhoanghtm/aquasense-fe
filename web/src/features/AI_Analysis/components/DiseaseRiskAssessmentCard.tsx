import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Activity,
  Bug,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  getDiseaseRiskAssessment,
  type DiseaseRiskResponse,
} from "../../../services/aiApi";
import { formatVietnamDateTime } from "../../../utils/date";

interface DiseaseRiskAssessmentCardProps {
  pondId: string;
}

export const DiseaseRiskAssessmentCard: React.FC<DiseaseRiskAssessmentCardProps> = ({
  pondId,
}) => {
  const [data, setData] = useState<DiseaseRiskResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAssessment = useCallback(
    async (isRefresh = false) => {
      if (!pondId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await getDiseaseRiskAssessment(pondId, {
          refresh: isRefresh,
        });
        setData(res);
      } catch (err: any) {
        console.error("Lỗi đánh giá rủi ro dịch bệnh:", err);
        setError(err.message || "Không thể tải dữ liệu đánh giá rủi ro dịch bệnh.");
      } finally {
        setLoading(false);
      }
    },
    [pondId]
  );

  useEffect(() => {
    fetchAssessment(false);
  }, [fetchAssessment]);

  const getRiskBadge = (level: string, score?: number) => {
    const s = score != null ? ` (${Math.round(score * 100)}%)` : "";
    switch (level) {
      case "CRITICAL":
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--danger-subtle)] border border-rose-500/50 text-[var(--danger-on-subtle)]">
            <AlertTriangle size={12} />
            <span>Rủi ro cao{s}</span>
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--warning-subtle)] border border-amber-500/50 text-[var(--warning-on-subtle)]">
            <AlertTriangle size={12} />
            <span>Rủi ro trung bình{s}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-950/80 border border-teal-500/50 text-teal-300">
            <CheckCircle2 size={12} />
            <span>Rủi ro thấp{s}</span>
          </span>
        );
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 sm:p-6 shadow-md flex flex-col gap-4 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--divider)]">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400 border border-purple-500/30">
              <Bug size={18} />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[var(--text-heading)]">
              Đánh giá rủi ro dịch bệnh (WSSV & AHPND/EMS)
            </h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Hệ thống AI phân tích rủi ro bùng phát đốm trắng và hoại tử gan tụy cấp dựa trên biến động môi trường 24h & dữ liệu đàn
          </p>
        </div>

        {/* Action button */}
        <div className="flex items-center gap-2">
          {data && (
            <div className="hidden sm:block text-right text-[11px] text-[var(--text-muted)]">
              <div>Hiệu lực đến:</div>
              <div className="font-mono text-[var(--brand-on-subtle)]">{formatVietnamDateTime(data.validUntil)}</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => fetchAssessment(true)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-800 bg-[var(--surface-sunken)] text-purple-300 text-xs font-semibold hover:bg-purple-950/40 transition cursor-pointer disabled:opacity-50"
            title="Đánh giá lại rủi ro mới nhất"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>{loading ? "Đang đánh giá..." : "Đánh giá lại"}</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="py-10 text-center text-xs text-rose-400">
          Lỗi: {error}
        </div>
      ) : loading && !data ? (
        <div className="py-14 text-center text-xs text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
          <RefreshCw size={24} className="animate-spin text-purple-400" />
          <span>Đang tính toán ma trận rủi ro dịch bệnh...</span>
        </div>
      ) : !data ? (
        <div className="py-10 text-center text-xs text-[var(--text-muted)]">
          Chưa có dữ liệu đánh giá dịch bệnh cho ao nuôi này.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Overall Risk Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[var(--surface-sunken)] to-[var(--surface)] border border-[var(--border-strong)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-500/20 border border-purple-500/40 text-purple-300">
                <ShieldAlert size={22} />
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Tổng thể rủi ro dịch bệnh trong ao</div>
                <div className="flex items-center gap-2.5 mt-0.5">
                  <span className="text-lg font-bold text-white">
                    {Math.round((data.overallRiskScore || 0) * 100)}%
                  </span>
                  {getRiskBadge(data.overallRiskLevel)}
                </div>
              </div>
            </div>

            <div className="text-xs text-[var(--text-muted)] text-left sm:text-right">
              <div>Thời điểm đánh giá:</div>
              <div className="font-mono text-[var(--text-body)]">{formatVietnamDateTime(data.assessedAt)}</div>
            </div>
          </div>

          {/* Diseases breakdown grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data.diseases || []).map((dis) => {
              const scorePct = Math.round((dis.riskScore || 0) * 100);
              const isHigh = dis.riskLevel === "HIGH" || dis.riskLevel === "CRITICAL";
              const isMed = dis.riskLevel === "MEDIUM";

              return (
                <div
                  key={dis.diseaseCode}
                  className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                    isHigh
                      ? "bg-[var(--danger-subtle)] border-rose-500/40"
                      : isMed
                      ? "bg-[var(--warning-subtle)] border-amber-500/40"
                      : "bg-[var(--surface-sunken)] border-[var(--border-strong)]"
                  }`}
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--divider)]">
                      <div>
                        <div className="text-[11px] font-mono font-bold text-purple-300">
                          {dis.diseaseCode}
                        </div>
                        <h4 className="text-sm font-bold text-white mt-0.5">
                          {dis.diseaseName}
                        </h4>
                      </div>
                      {getRiskBadge(dis.riskLevel, dis.riskScore)}
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[var(--text-muted)]">Mức độ rủi ro:</span>
                        <strong className="font-mono text-white">{scorePct}%</strong>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--surface-sunken)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isHigh ? "bg-rose-500" : isMed ? "bg-amber-400" : "bg-teal-400"
                          }`}
                          style={{ width: `${Math.min(scorePct, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Indicators */}
                    {dis.indicators && dis.indicators.length > 0 && (
                      <div className="mt-3">
                        <div className="text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider mb-1.5">
                          Dấu hiệu cảnh báo:
                        </div>
                        <ul className="space-y-1 text-xs text-[var(--text-body)]">
                          {dis.indicators.map((ind, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <ChevronRight size={13} className="text-purple-400 shrink-0 mt-0.5" />
                              <span>{ind}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Recommendations */}
                  {dis.recommendations && dis.recommendations.length > 0 && (
                    <div className="pt-2.5 border-t border-[var(--divider)]">
                      <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                        <Sparkles size={12} /> Hướng xử lý:
                      </div>
                      <ul className="space-y-1 text-xs text-[var(--text-body)]">
                        {dis.recommendations.map((rec, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Input Snapshot Metrics */}
          {data.inputSnapshot && (
            <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--panel-border)]">
              <h5 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-3">
                <Activity size={14} className="text-cyan-400" />
                <span>Thông số đầu vào dùng để tính toán</span>
              </h5>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
                {/* DO */}
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)]">
                  <div className="text-[11px] text-[var(--text-subtle)]">Oxy DO hiện tại</div>
                  <div className="font-bold text-teal-300 font-mono mt-0.5">
                    {data.inputSnapshot.currentDO != null ? `${data.inputSnapshot.currentDO} mg/L` : "--"}
                  </div>
                </div>

                {/* pH */}
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)]">
                  <div className="text-[11px] text-[var(--text-subtle)]">Độ pH hiện tại</div>
                  <div className="font-bold text-[var(--warning-on-subtle)] font-mono mt-0.5">
                    {data.inputSnapshot.currentPH != null ? data.inputSnapshot.currentPH : "--"}
                  </div>
                </div>

                {/* Temp Delta */}
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)]">
                  <div className="text-[11px] text-[var(--text-subtle)]">Biến thiên nhiệt 24h</div>
                  <div className="font-bold text-orange-300 font-mono mt-0.5">
                    {data.inputSnapshot.temperatureDelta24h != null
                      ? `Δ ${data.inputSnapshot.temperatureDelta24h} °C`
                      : "--"}
                  </div>
                </div>

                {/* Salinity */}
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)]">
                  <div className="text-[11px] text-[var(--text-subtle)]">Độ mặn</div>
                  <div className="font-bold text-[var(--brand-on-subtle)] font-mono mt-0.5">
                    {data.inputSnapshot.salinity != null ? `${data.inputSnapshot.salinity} ppt` : "--"}
                  </div>
                </div>

                {/* DOC */}
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)]">
                  <div className="text-[11px] text-[var(--text-subtle)]">Ngày nuôi (DOC)</div>
                  <div className="font-bold text-purple-300 font-mono mt-0.5">
                    {data.inputSnapshot.daysOfCulture != null ? `${data.inputSnapshot.daysOfCulture} ngày` : "Chưa có vụ"}
                  </div>
                </div>

                {/* Density */}
                <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)]">
                  <div className="text-[11px] text-[var(--text-subtle)]">Mật độ thả giống</div>
                  <div className="font-bold text-white font-mono mt-0.5">
                    {data.inputSnapshot.shrimpDensity != null ? `${data.inputSnapshot.shrimpDensity} con/m²` : "--"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DiseaseRiskAssessmentCard;
