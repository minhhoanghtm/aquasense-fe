interface AlertSummary {
  danger: number;
  warning: number;
  resolved: number;
}

interface AlertSummaryBarProps {
  data: AlertSummary;
  className?: string;
}

const AlertSummaryBar = ({ data, className = "" }: AlertSummaryBarProps) => {
  const total = (data.danger + data.warning + data.resolved) || 1;
  const dangerPercentage = (data.danger / total) * 100;
  const warningPercentage = (data.warning / total) * 100;
  const resolvedPercentage = (data.resolved / total) * 100;

  return (
    <div className={`w-full flex flex-col gap-3 ${className}`}>
      {/* Alert summary bar */}
      <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
        {data.danger > 0 && (
          <div
            className="bg-[var(--danger-bg)] h-full transition-all duration-300"
            style={{ width: `${dangerPercentage}%` }}
          />
        )}
        {data.warning > 0 && (
          <div
            className="bg-[var(--warning-solid)] h-full transition-all duration-300"
            style={{ width: `${warningPercentage}%` }}
          />
        )}
        {data.resolved > 0 && (
          <div
            className="bg-[var(--success-solid)] h-full transition-all duration-300"
            style={{ width: `${resolvedPercentage}%` }}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-6 text-xs text-(--text-muted) flex-wrap">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--danger-bg)] shrink-0" />
          <span>
            <strong className="font-semibold text-(--text-primary) tabular-nums">{data.danger}</strong> Nguy hiểm
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--warning-solid)] shrink-0" />
          <span>
            <strong className="font-semibold text-(--text-primary) tabular-nums">{data.warning}</strong> Cảnh báo
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--success-solid)] shrink-0" />
          <span>
            <strong className="font-semibold text-(--text-primary) tabular-nums">{data.resolved}</strong> Đã xử lý
          </span>
        </div>
      </div>
    </div>
  );
};

export default AlertSummaryBar;
