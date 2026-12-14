import React, { useState, useEffect, useCallback } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Sparkles,
  TrendingUp,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Thermometer,
  ShieldAlert,
  Sliders,
  ChevronRight,
  Info,
} from "lucide-react";
import {
  getWaterQualityForecast,
  type WaterQualityForecastResponse,
} from "../../../services/aiApi";
import { formatVietnamDateTime } from "../../../utils/date";

interface WaterQualityForecastMultiHoursProps {
  pondId: string;
}

export const WaterQualityForecastMultiHours: React.FC<WaterQualityForecastMultiHoursProps> = ({
  pondId,
}) => {
  const [horizonHours, setHorizonHours] = useState<12 | 24>(24);
  const [stepHours, setStepHours] = useState<1 | 2>(1);
  const [data, setData] = useState<WaterQualityForecastResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeMetric, setActiveMetric] = useState<"all" | "do" | "ph" | "temp">("all");

  const fetchForecast = useCallback(
    async (isRefresh = false) => {
      if (!pondId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await getWaterQualityForecast(pondId, {
          horizonHours,
          stepHours,
          refresh: isRefresh,
        });
        setData(res);
      } catch (err: any) {
        console.error("Lỗi tải dự báo chất lượng nước:", err);
        setError(err.message || "Không thể tải dữ liệu dự báo chất lượng nước.");
      } finally {
        setLoading(false);
      }
    },
    [pondId, horizonHours, stepHours]
  );

  useEffect(() => {
    fetchForecast(false);
  }, [fetchForecast]);

  const chartData = (data?.series || []).map((pt) => {
    let timeLabel = `+${pt.offsetHours}h`;
    try {
      const d = new Date(pt.predictedTime);
      timeLabel = `${d.getHours()}:00 (+${pt.offsetHours}h)`;
    } catch {
      // fallback
    }

    return {
      time: timeLabel,
      fullTime: pt.predictedTime,
      offset: pt.offsetHours,
      do: pt.predictedDO != null ? Number(Number(pt.predictedDO).toFixed(2)) : null,
      ph: pt.predictedPH != null ? Number(Number(pt.predictedPH).toFixed(2)) : null,
      temp: pt.predictedTemperature != null ? Number(Number(pt.predictedTemperature).toFixed(1)) : null,
      riskScore: Math.round((pt.riskScore || 0) * 100),
      riskLevel: pt.riskLevel,
    };
  });

  return (
    <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 sm:p-6 shadow-md flex flex-col gap-4 text-left">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--divider)]">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/15 text-teal-400 border border-teal-500/30">
              <TrendingUp size={18} />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[var(--text-heading)]">
              Dự báo chất lượng nước đa khung giờ ({horizonHours} giờ tới)
            </h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Mô hình AI dự báo chuỗi thời gian nồng độ Oxy hòa tan (DO), pH và Nhiệt độ theo từng giờ
          </p>
        </div>

        {/* Controls: Horizon, Step, Refresh */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Horizon toggle */}
          <div className="flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setHorizonHours(12)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                horizonHours === 12
                  ? "bg-teal-500/20 text-teal-300 shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              12 Giờ
            </button>
            <button
              type="button"
              onClick={() => setHorizonHours(24)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                horizonHours === 24
                  ? "bg-teal-500/20 text-teal-300 shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              24 Giờ
            </button>
          </div>

          {/* Step toggle */}
          <div className="flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-sunken)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStepHours(1)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                stepHours === 1
                  ? "bg-teal-500/20 text-teal-300 shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Bước 1h
            </button>
            <button
              type="button"
              onClick={() => setStepHours(2)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                stepHours === 2
                  ? "bg-teal-500/20 text-teal-300 shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Bước 2h
            </button>
          </div>

          {/* Refresh button */}
          <button
            type="button"
            onClick={() => fetchForecast(true)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--brand-on-subtle)] text-xs font-semibold hover:bg-cyan-900/40 transition cursor-pointer disabled:opacity-50"
            title="Tính toán lại dự báo mới"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>{loading ? "Đang tính..." : "Tính lại"}</span>
          </button>
        </div>
      </div>

      {/* Fallback warning if heuristic */}
      {data?.isFallback && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-[var(--warning-subtle)] text-[var(--warning-on-subtle)] text-xs flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0 text-amber-400" />
          <span>
            Dự báo đang sử dụng quy tắc Heuristic dự phòng do dịch vụ AI microservice tạm gián đoạn hoặc dữ liệu cảm biến đang được bù đắp.
          </span>
        </div>
      )}

      {error ? (
        <div className="py-12 text-center text-xs text-rose-400">
          Lỗi: {error}
        </div>
      ) : loading && !data ? (
        <div className="py-16 text-center text-xs text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
          <RefreshCw size={24} className="animate-spin text-teal-400" />
          <span>Đang phân tích và dự báo chuỗi thời gian...</span>
        </div>
      ) : !data || chartData.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--text-muted)]">
          Chưa có dữ liệu dự báo cho vuông nuôi này. Hãy bấm "Tính lại" hoặc kiểm tra cảm biến.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Peak Risk Summary Banner */}
          {data.summary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Peak Risk Score */}
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                  <ShieldAlert size={13} className="text-rose-400" />
                  <span>Điểm rủi ro đỉnh ({data.summary.peakRiskOffsetHours}h tới)</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-xl font-bold font-mono text-rose-400">
                    {Math.round((data.summary.peakRiskScore || 0) * 100)}%
                  </span>
                  <span className="text-[11px] text-[var(--text-subtle)]">
                    lúc {formatVietnamDateTime(data.summary.peakRiskTime)}
                  </span>
                </div>
              </div>

              {/* DO Forecast summary */}
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                  <Droplets size={13} className="text-teal-400" />
                  <span>Dự báo Oxy hòa tan (DO)</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2 text-xs">
                  <span className="font-bold text-teal-300 font-mono text-base">
                    {Number(data.summary.minDO).toFixed(1)} - {Number(data.summary.maxDO).toFixed(1)}
                  </span>
                  <span className="text-[var(--text-muted)] font-mono">mg/L (TB: {Number(data.summary.avgDO).toFixed(1)})</span>
                </div>
              </div>

              {/* pH Forecast summary */}
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                  <Sliders size={13} className="text-amber-400" />
                  <span>Dự báo độ pH</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2 text-xs">
                  <span className="font-bold text-[var(--warning-on-subtle)] font-mono text-base">
                    {Number(data.summary.minPH).toFixed(2)} - {Number(data.summary.maxPH).toFixed(2)}
                  </span>
                  <span className="text-[var(--text-muted)]">dải an toàn</span>
                </div>
              </div>

              {/* Temp Forecast summary */}
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-strong)]">
                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                  <Thermometer size={13} className="text-orange-400" />
                  <span>Dự báo nhiệt độ</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2 text-xs">
                  <span className="font-bold text-orange-300 font-mono text-base">
                    {Number(data.summary.minTemperature).toFixed(1)} - {Number(data.summary.maxTemperature).toFixed(1)}
                  </span>
                  <span className="text-[var(--text-muted)] font-mono">°C</span>
                </div>
              </div>
            </div>
          )}

          {/* Metric filter buttons */}
          <div className="flex items-center gap-2 pt-1">
            <span className="text-xs text-[var(--text-muted)] font-medium">Hiển thị đường:</span>
            <button
              type="button"
              onClick={() => setActiveMetric("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeMetric === "all"
                  ? "bg-slate-700 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setActiveMetric("do")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                activeMetric === "do"
                  ? "bg-teal-500/20 text-teal-300 border border-teal-500/40"
                  : "text-teal-400 hover:text-teal-300"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-teal-400" /> DO (mg/L)
            </button>
            <button
              type="button"
              onClick={() => setActiveMetric("ph")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                activeMetric === "ph"
                  ? "bg-amber-500/20 text-[var(--warning-on-subtle)] border border-amber-500/40"
                  : "text-amber-400 hover:text-[var(--warning-on-subtle)]"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-amber-400" /> pH
            </button>
            <button
              type="button"
              onClick={() => setActiveMetric("temp")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                activeMetric === "temp"
                  ? "bg-orange-500/20 text-orange-300 border border-orange-500/40"
                  : "text-orange-400 hover:text-orange-300"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-orange-400" /> Nhiệt độ (°C)
            </button>
          </div>

          {/* Chart */}
          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorDO" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#0e3a47" />
                <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const p = payload[0]?.payload;
                    return (
                      <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 shadow-xl text-xs text-left">
                        <div className="font-semibold text-white border-b border-[var(--border-strong)] pb-1 mb-1.5 flex items-center justify-between gap-4">
                          <span>{label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              p.riskScore > 60
                                ? "bg-[var(--danger-subtle)] text-[var(--danger-on-subtle)]"
                                : p.riskScore > 30
                                ? "bg-[var(--warning-subtle)] text-[var(--warning-on-subtle)]"
                                : "bg-teal-950 text-teal-300"
                            }`}
                          >
                            Rủi ro: {p.riskScore}%
                          </span>
                        </div>
                        <div className="space-y-1">
                          {p.do != null && (
                            <div className="flex items-center justify-between gap-4 text-teal-300">
                              <span>Oxy hòa tan (DO):</span>
                              <strong className="font-mono">{p.do} mg/L</strong>
                            </div>
                          )}
                          {p.ph != null && (
                            <div className="flex items-center justify-between gap-4 text-[var(--warning-on-subtle)]">
                              <span>Độ pH:</span>
                              <strong className="font-mono">{p.ph}</strong>
                            </div>
                          )}
                          {p.temp != null && (
                            <div className="flex items-center justify-between gap-4 text-orange-300">
                              <span>Nhiệt độ nước:</span>
                              <strong className="font-mono">{p.temp} °C</strong>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                {(activeMetric === "all" || activeMetric === "do") && (
                  <Area
                    type="monotone"
                    dataKey="do"
                    name="Oxy hòa tan (DO)"
                    stroke="#2dd4bf"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorDO)"
                  />
                )}
                {(activeMetric === "all" || activeMetric === "ph") && (
                  <Line
                    type="monotone"
                    dataKey="ph"
                    name="Độ pH"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#f59e0b" }}
                  />
                )}
                {(activeMetric === "all" || activeMetric === "temp") && (
                  <Line
                    type="monotone"
                    dataKey="temp"
                    name="Nhiệt độ (°C)"
                    stroke="#fb923c"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#fb923c" }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* AI Factors & Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--divider)]">
            {/* Risk factors */}
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-2">
                <Info size={13} className="text-teal-400" />
                <span>Yếu tố rủi ro chính</span>
              </h5>
              {data.factors && data.factors.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-[var(--text-body)]">
                  {data.factors.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ChevronRight size={14} className="text-teal-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-[var(--text-muted)] italic">
                  Không có yếu tố bất thường đáng ngại trong khung giờ này.
                </div>
              )}
            </div>

            {/* AI Recommendations */}
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-2">
                <Sparkles size={13} className="text-amber-400" />
                <span>Khuyến nghị can thiệp thông minh</span>
              </h5>
              {data.recommendations && data.recommendations.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-[var(--text-body)]">
                  {data.recommendations.map((r, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-[var(--text-muted)] italic">
                  Chất lượng nước được dự báo duy trì ổn định trong ngưỡng an toàn.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WaterQualityForecastMultiHours;
