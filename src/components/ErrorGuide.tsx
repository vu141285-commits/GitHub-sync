import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const KNOWN_ERRORS = [
  {
    error: 'no matches found for ... [4K] ...',
    cause: 'Tên file có dấu ngoặc vuông [ ], lệnh gh hiểu nhầm là mẫu tìm kiếm glob.',
    fix: 'Bật "Đổi tên an toàn" ở cấu hình trên để tự bỏ dấu [ ] trước khi upload.',
  },
  {
    error: 'GetFileAttributesEx ... : The system cannot find the file specified',
    cause: 'Tên file có dấu # — gh cắt đứt đường dẫn tại # vì dùng để tách nhãn hiển thị.',
    fix: 'Bật "Đổi tên an toàn" để thay dấu # và emoji bằng gạch ngang.',
  },
  {
    error: 'HTTP 422: ReleaseAsset.name already exists',
    cause: 'File đã có sẵn trên Release nhưng tên cũ có dấu cách / tiếng Việt khiến --clobber không khớp tên.',
    fix: 'Dùng lệnh "Upload song song & tự BỎ QUA file đã có sẵn" hoặc xóa bản cũ có dấu ở mục Xem & xóa trên Git.',
  },
];

export function ErrorGuide() {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label="Cách xử lý lỗi thường gặp"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
      >
        <div className="min-w-0">
          <span className="text-sm font-semibold text-slate-900">
            Xử lý nhanh 3 lỗi thường gặp khi upload
          </span>
          <span className="hidden sm:inline text-sm text-slate-500 ml-2">
            no matches found · cắt tên tại dấu # · HTTP 422 trùng tên
          </span>
        </div>
        <span className="text-slate-500 shrink-0">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-200 divide-y divide-slate-100">
          {KNOWN_ERRORS.map((row) => (
            <div
              key={row.error}
              className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 text-sm"
            >
              <div className="md:col-span-4 font-mono text-xs text-red-700 break-words">
                {row.error}
              </div>
              <div className="md:col-span-4 text-slate-600 leading-relaxed">
                {row.cause}
              </div>
              <div className="md:col-span-4 text-slate-900 leading-relaxed">
                {row.fix}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
