import { useState, useEffect } from "react";
import {
  Bell,
  Cpu,
  Sparkles,
  CheckCircle2,
  Save,
  Volume2,
  MessageSquare,
  Mail,
  BellRing,
  Sliders,
  Check,
  AlertCircle,
  Loader2,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import Dropdown from "../../components/Dropdown";
import {
  getMyPreferences,
  updateMyPreferences,
  type NotificationPreference,
} from "../../services/notificationApi";

export default function PreferencesTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  // Notification Preferences (Backend)
  const [smsCritical, setSmsCritical] = useState(true);
  const [smsWarning, setSmsWarning] = useState(false);
  const [emailCritical, setEmailCritical] = useState(true);
  const [emailWarning, setEmailWarning] = useState(false);
  const [fcmCritical, setFcmCritical] = useState(true);
  const [fcmWarning, setFcmWarning] = useState(true);

  // Local preferences
  const [soundAlarm, setSoundAlarm] = useState(false);
  const [pollInterval, setPollInterval] = useState("10");
  const [aiAutoRecommend, setAiAutoRecommend] = useState(true);

  // Load preferences from backend and localStorage on mount
  useEffect(() => {
    const fetchPrefs = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        // Load local preferences
        try {
          const rawLocal = localStorage.getItem("aquasense_user_prefs");
          if (rawLocal) {
            const parsed = JSON.parse(rawLocal);
            if (typeof parsed.soundAlarm === "boolean") setSoundAlarm(parsed.soundAlarm);
            if (parsed.pollInterval) setPollInterval(String(parsed.pollInterval));
            if (typeof parsed.aiAutoRecommend === "boolean") setAiAutoRecommend(parsed.aiAutoRecommend);
          }
        } catch {
          // ignore localStorage parsing errors
        }

        // Load backend notification preferences
        const backendPrefs: NotificationPreference[] = await getMyPreferences();
        if (Array.isArray(backendPrefs) && backendPrefs.length > 0) {
          backendPrefs.forEach((p) => {
            if (p.channel === "SMS") {
              if (p.severity === "CRITICAL") setSmsCritical(p.enabled);
              if (p.severity === "WARNING") setSmsWarning(p.enabled);
            } else if (p.channel === "EMAIL") {
              if (p.severity === "CRITICAL") setEmailCritical(p.enabled);
              if (p.severity === "WARNING") setEmailWarning(p.enabled);
            } else if (p.channel === "FCM") {
              if (p.severity === "CRITICAL") setFcmCritical(p.enabled);
              if (p.severity === "WARNING") setFcmWarning(p.enabled);
            }
          });
        }
      } catch (err: any) {
        console.error("Lỗi khi tải cấu hình thông báo từ backend:", err);
        setErrorMsg(err.message || "Không thể tải cài đặt thông báo từ máy chủ.");
      } finally {
        setLoading(false);
      }
    };

    fetchPrefs();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    setIsSaved(false);

    try {
      // 1. Save to backend
      await updateMyPreferences([
        { channel: "SMS", severity: "CRITICAL", enabled: smsCritical },
        { channel: "SMS", severity: "WARNING", enabled: smsWarning },
        { channel: "EMAIL", severity: "CRITICAL", enabled: emailCritical },
        { channel: "EMAIL", severity: "WARNING", enabled: emailWarning },
        { channel: "FCM", severity: "CRITICAL", enabled: fcmCritical },
        { channel: "FCM", severity: "WARNING", enabled: fcmWarning },
      ]);

      // 2. Save local preferences
      const localPrefs = {
        smsAlert: smsCritical || smsWarning,
        emailAlert: emailCritical || emailWarning,
        pushNotification: fcmCritical || fcmWarning,
        soundAlarm,
        pollInterval,
        aiAutoRecommend,
      };
      localStorage.setItem("aquasense_user_prefs", JSON.stringify(localPrefs));

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err: any) {
      console.error("Lỗi lưu cấu hình thông báo:", err);
      setErrorMsg(err.message || "Không thể lưu cài đặt thông báo lên máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  const channelCards = [
    {
      id: "fcm",
      title: "Thông báo đẩy Web / FCM Push",
      description: "Nhận thông báo trực tiếp trên giao diện trình duyệt hoặc ứng dụng di động ngay khi có cảnh báo mới.",
      icon: BellRing,
      color: "text-[var(--accent)] bg-[var(--accent)]/15 border-[var(--accent)]/30",
      criticalEnabled: fcmCritical,
      onToggleCritical: () => setFcmCritical(!fcmCritical),
      warningEnabled: fcmWarning,
      onToggleWarning: () => setFcmWarning(!fcmWarning),
    },
    {
      id: "sms",
      title: "Tin nhắn SMS",
      description: "Gửi tin nhắn SMS trực tiếp tới số điện thoại của bạn qua tổng đài viễn thông eSMS.",
      icon: MessageSquare,
      color: "text-amber-400 bg-amber-500/15 border-amber-500/30",
      criticalEnabled: smsCritical,
      onToggleCritical: () => setSmsCritical(!smsCritical),
      warningEnabled: smsWarning,
      onToggleWarning: () => setSmsWarning(!smsWarning),
    },
    {
      id: "email",
      title: "Hộp thư Email",
      description: "Gửi email chi tiết bao gồm chỉ số vượt ngưỡng và hướng dẫn xử lý tức thì về hòm thư đăng ký.",
      icon: Mail,
      color: "text-cyan-400 bg-cyan-500/15 border-cyan-500/30",
      criticalEnabled: emailCritical,
      onToggleCritical: () => setEmailCritical(!emailCritical),
      warningEnabled: emailWarning,
      onToggleWarning: () => setEmailWarning(!emailWarning),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Alert Error if any */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm flex items-start gap-3">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Đã xảy ra lỗi</div>
            <div className="text-xs text-rose-300/80 mt-0.5">{errorMsg}</div>
          </div>
        </div>
      )}

      {/* 1. Kênh thông báo cảnh báo đa kênh (Backend Synced) */}
      <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 sm:p-7 backdrop-blur-xl shadow-lg">
        {/* Header */}
        <div className="flex flex-col gap-1 pb-5 border-b border-[var(--divider)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)]/15 text-[var(--accent)]">
                <Bell size={18} />
              </div>
              <h3 className="text-lg font-bold text-[var(--text-heading)]">
                Kênh thông báo & Cảnh báo khẩn cấp
              </h3>
            </div>
            {loading && (
              <span className="flex items-center gap-1.5 text-xs text-cyan-300">
                <Loader2 size={14} className="animate-spin" /> Đang tải cấu hình...
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)] pl-10.5">
            Cấu hình bật/tắt nhận thông báo qua SMS, Email và Push Notification theo từng mức độ nghiêm trọng (đồng bộ với máy chủ)
          </p>
        </div>

        {/* Channels Grid */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {channelCards.map((ch) => {
            const Icon = ch.icon;
            const anyActive = ch.criticalEnabled || ch.warningEnabled;

            return (
              <div
                key={ch.id}
                className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-4 ${
                  anyActive
                    ? "bg-[var(--panel-bg)] border-[var(--panel-border-strong)] shadow-sm"
                    : "bg-[var(--panel-bg)]/60 border-[var(--panel-border)]/50 opacity-80"
                }`}
              >
                <div>
                  <div className="flex items-center gap-3 mb-2.5">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${ch.color}`}>
                      <Icon size={19} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--text-heading)]">
                        {ch.title}
                      </h4>
                      {anyActive ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                          <Check size={11} /> Đang kích hoạt
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500 font-medium">Đã tắt toàn bộ</span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {ch.description}
                  </p>
                </div>

                {/* Severity toggles */}
                <div className="pt-3 border-t border-[var(--divider)] space-y-2.5">
                  {/* Critical Toggle */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-rose-300">
                      <ShieldAlert size={14} /> Mức Nguy hiểm (Critical)
                    </span>
                    <button
                      type="button"
                      onClick={ch.onToggleCritical}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        ch.criticalEnabled ? "bg-rose-500" : "bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          ch.criticalEnabled ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Warning Toggle */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-amber-300">
                      <AlertTriangle size={14} /> Mức Cảnh báo (Warning)
                    </span>
                    <button
                      type="button"
                      onClick={ch.onToggleWarning}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        ch.warningEnabled ? "bg-amber-500" : "bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          ch.warningEnabled ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Còi báo động trình duyệt */}
        <div className="mt-4 p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg-dark)]/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-rose-400 bg-rose-500/15 border-rose-500/30">
              <Volume2 size={19} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[var(--text-heading)]">
                Âm thanh còi báo động trình duyệt
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                Phát âm thanh cảnh báo trực tiếp từ loa máy tính khi phát hiện chỉ số môi trường bất thường nguy hiểm.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSoundAlarm(!soundAlarm)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
              soundAlarm ? "bg-[var(--accent)]" : "bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                soundAlarm ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* 2. Cấu hình cảm biến & AI */}
      <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 sm:p-7 backdrop-blur-xl shadow-lg">
        {/* Header */}
        <div className="flex flex-col gap-1 pb-5 border-b border-[var(--divider)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)]/15 text-[var(--accent)]">
              <Cpu size={18} />
            </div>
            <h3 className="text-lg font-bold text-[var(--text-heading)]">
              Tần suất đồng bộ & Trợ lý AI
            </h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] pl-10.5">
            Cấu hình tốc độ đồng bộ dữ liệu cảm biến IoT và gợi ý can thiệp từ mô hình AI
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Chu kỳ cập nhật */}
          <div className="relative z-20 space-y-2 p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)]">
            <label className="text-xs font-bold text-[var(--text-body)] flex items-center gap-1.5 uppercase tracking-wider">
              <Sliders size={14} className="text-[var(--accent)]" />
              Chu kỳ cập nhật cảm biến
            </label>
            <p className="text-xs text-[var(--text-muted)]">
              Tần suất lấy mẫu dữ liệu từ trạm Gateway đo pH, DO, Salinity
            </p>
            <div className="mt-2">
              <Dropdown
                value={pollInterval}
                options={[
                  { label: "Thời gian thực (5 giây / lần)", value: "5" },
                  { label: "Tiêu chuẩn (10 giây / lần)", value: "10" },
                  { label: "Tiết kiệm mạng (30 giây / lần)", value: "30" },
                  { label: "Định kỳ (1 phút / lần)", value: "60" },
                ]}
                onChange={setPollInterval}
                searchPlaceholder="Tìm chu kỳ..."
              />
            </div>
          </div>

          {/* Tự động phân tích AI */}
          <div className="relative z-20 space-y-2 p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)]">
            <label className="text-xs font-bold text-[var(--text-body)] flex items-center gap-1.5 uppercase tracking-wider">
              <Sparkles size={14} className="text-[var(--accent)]" />
              Tự động phân tích & Khuyến nghị AI
            </label>
            <p className="text-xs text-[var(--text-muted)]">
              Tự động chẩn đoán bất thường và đề xuất giải pháp xử lý nước
            </p>
            <div className="mt-2">
              <Dropdown
                value={aiAutoRecommend ? "true" : "false"}
                options={[
                  { label: "Bật - Phân tích & Gợi ý hành động tự động", value: "true" },
                  { label: "Tắt - Chỉ hiển thị dữ liệu thuần", value: "false" },
                ]}
                onChange={(val) => setAiAutoRecommend(val === "true")}
                searchPlaceholder="Tìm tùy chọn..."
              />
            </div>
          </div>
        </div>

        {/* Save Bar */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 border-t border-[var(--divider)]">
          {isSaved ? (
            <span className="flex items-center gap-1.5 text-xs text-[var(--success)] font-medium">
              <CheckCircle2 size={16} /> Đã lưu cài đặt lên máy chủ thành công!
            </span>
          ) : (
            <span className="text-xs text-[var(--text-subtle)]">
              Cài đặt sẽ được gửi và đồng bộ với hệ thống máy chủ thông báo cảnh báo tức thì.
            </span>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-bright)] text-[var(--text-on-accent)] px-6 py-2.5 text-sm font-bold shadow-lg shadow-[var(--accent)]/25 hover:shadow-[var(--accent)]/40 hover:brightness-105 active:scale-[0.98] transition duration-200 cursor-pointer w-full sm:w-auto disabled:opacity-50"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span>{saving ? "Đang lưu lên máy chủ..." : "Lưu tất cả tùy chọn"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
