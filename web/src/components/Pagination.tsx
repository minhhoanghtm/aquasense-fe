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
    : `w-full flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)]/80 text-xs text-[var(--text-muted)] shadow-md ${className}`;

  return (
    <div className={containerClasses}>
      {/* Bên trái: Thông tin hiển thị + Chọn số dòng/trang */}
      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
        <div>
          Hiển thị{" "}
          <strong className="text-slate-100 font-semibold">
            {startItem}–{endItem}
          </strong>{" "}
          trong <strong className="text-slate-100 font-semibold">{totalItems}</strong> {itemLabel}
        </div>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden md:inline">Số dòng:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="px-2.5 py-1 rounded-xl border border-[var(--panel-border)] bg-[#041a22] text-xs font-semibold text-slate-200 focus:border-cyan-400 focus:outline-none cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[#041a22] text-slate-200">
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
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[#041920] text-slate-300 hover:text-white hover:border-cyan-500/40 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
          title="Trang trước"
        >
          <ChevronLeft size={16} />
        </button>

        {getPageNumbers().map((p, idx) => {
          if (p === "...") {
            return (
              <span key={`ellipsis-${idx}`} className="px-2 text-slate-500 select-none">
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
              className={`flex h-8 w-8 items-center justify-center rounded-xl border text-xs font-bold transition cursor-pointer ${
                isCurrent
                  ? "border-cyan-400 bg-cyan-500 text-[#041920] shadow-md shadow-cyan-500/20"
                  : "border-[var(--panel-border)] bg-[#041920] text-slate-300 hover:text-white hover:border-slate-500"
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
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[#041920] text-slate-300 hover:text-white hover:border-cyan-500/40 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
          title="Trang sau"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
