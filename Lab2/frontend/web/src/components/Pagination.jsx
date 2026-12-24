import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/cn";

export function paginate(items, page, pageSize = 5) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    page: safePage,
    totalPages,
    sliced: items.slice(start, start + pageSize),
    startIndex: start + 1,
    endIndex: Math.min(start + pageSize, items.length),
  };
}

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) {
    pages.push("ellipsis-left");
  }
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < totalPages - 1) {
    pages.push("ellipsis-right");
  }
  pages.push(totalPages);

  return pages;
}

export default function Pagination({
  page,
  totalItems,
  pageSize = 5,
  onPageChange,
}) {
  const totalPages = Math.ceil(totalItems / pageSize);
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  const pageItems = getPageNumbers(safePage, totalPages);

  return (
    <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <span className="text-xs text-slate-500 font-mono">
        Hiển thị {start}–{end} / {totalItems} mục
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none px-2.5 py-1 text-xs font-bold text-slate-600 transition"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Trước
        </button>

        {pageItems.map((item) =>
          typeof item === "string" ? (
            <span
              key={item}
              className="px-1.5 py-1 text-xs font-bold text-slate-400 select-none"
            >
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={cn(
                "min-w-[28px] rounded-lg border px-2 py-1 text-xs font-bold transition",
                item === safePage
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none px-2.5 py-1 text-xs font-bold text-slate-600 transition"
        >
          Sau
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
