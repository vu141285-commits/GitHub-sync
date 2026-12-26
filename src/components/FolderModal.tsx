import { useEffect, useState, type FormEvent } from 'react';
import { FolderPlus, X } from 'lucide-react';

interface FolderModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (path: string, label: string) => void;
}

export function FolderModal({ open, onClose, onSave }: FolderModalProps) {
  const [path, setPath] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPath('');
    setLabel('');
    setError('');

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanedPath = path.trim().replace(/^["']|["']$/g, '');
    if (!cleanedPath) {
      setError('Vui lòng dán hoặc nhập đường dẫn thư mục trên PC.');
      return;
    }
    const cleanedLabel = label.trim() || cleanedPath;
    onSave(cleanedPath, cleanedLabel);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="folder-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Thêm thư mục chọn nhanh
              </h2>
              <p className="text-xs text-slate-500">
                Toàn bộ lệnh sẽ tự cập nhật và lưu thành nút bấm nhanh.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="custom-folder-path"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Đường dẫn thư mục trên PC Windows
            </label>
            <input
              id="custom-folder-path"
              type="text"
              autoFocus
              value={path}
              onChange={(e) => {
                setPath(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: E:\Phim hoặc G:\clip"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="custom-folder-label"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Tên nút hiển thị (không bắt buộc)
            </label>
            <input
              id="custom-folder-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Để trống sẽ dùng đúng đường dẫn ở trên"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0"
            >
              Lưu &amp; áp dụng
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
