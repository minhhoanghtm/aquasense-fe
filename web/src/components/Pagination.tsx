import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize?: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  className?: string;
  compact?: boolean;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  pageSize = 10,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  itemLabel = "mục",
  className = "",
  compact = false,
}) => {
  if (totalItems === 0) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Sinh danh sách số trang thông minh
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = compact ? 3 : 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > (compact ? 2 : 3)) pages.push("...");

      const start = Math.max(2, currentPage - (compact ? 0 : 1));
      const end = Math.min(totalPages - 1, currentPage + (compact ? 0 : 1));

      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }

      if (currentPage < totalPages - (compact ? 1 : 2)) pages.push("...");
      if (!pages.includes(totalPages)) pages.push(totalPages);
    }

    return pages;
  };

  const containerClasses = compact
    ? `w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)] ${className}`
    : `w-full flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-xs text-[var(--text-muted)] ${className}`;

  return (
    <div className={containerClasses}>
      {/* Bên trái: Thông tin hiển thị + Chọn số dòng/trang */}
      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
        <div>
          Hiển thị{" "}
          <strong className="text-[var(--text-heading)] font-semibold tabular-nums">
            {startItem}–{endItem}
          </strong>{" "}
          trong <strong className="text-[var(--text-heading)] font-semibold tabular-nums">{totalItems}</strong> {itemLabel}
        </div>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden md:inline">Số dòng:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="px-2.5 py-1.5 min-h-[32px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-sunken)] text-xs font-semibold text-[var(--text-heading)] focus:border-[var(--brand)] focus:outline-none cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[var(--surface)] text-[var(--text-heading)]">
                  {opt} / trang
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Bên phải: Nút Trước, Các số trang, Nút Sau */}
      <div className="flex items-center gap-1.5 self-center sm:self-auto">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-sunken)] text-[var(--text-body)] hover:text-[var(--text-heading)] hover:border-[var(--brand)] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          title="Trang trước"
          aria-label="Trang trước"
        >
          <ChevronLeft size={16} />
        </button>

        {getPageNumbers().map((p, idx) => {
          if (p === "...") {
            return (
              <span key={`ellipsis-${idx}`} className="px-2 text-[var(--text-subtle)] select-none">
                ...
              </span>
            );
          }

          const isCurrent = p === currentPage;
          return (
            <button
              type="button"
              key={`page-${p}`}
              onClick={() => onPageChange(Number(p))}
              className={`flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition cursor-pointer ${
                isCurrent
                  ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-fg)]"
                  : "border-[var(--border-strong)] bg-[var(--surface-sunken)] text-[var(--text-body)] hover:text-[var(--text-heading)] hover:border-[var(--brand)]"
              }`}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-sunken)] text-[var(--text-body)] hover:text-[var(--text-heading)] hover:border-[var(--brand)] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          title="Trang sau"
          aria-label="Trang sau"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
