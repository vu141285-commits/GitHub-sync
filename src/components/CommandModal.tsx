import { useEffect, useState, type FormEvent } from 'react';
import { Terminal, X } from 'lucide-react';
import type { BuiltInCategory, CommandItem } from '../types/commands';

interface CommandModalProps {
  open: boolean;
  editingCommand: CommandItem | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    description: string;
    note: string;
    category: BuiltInCategory | 'custom';
    ps7: string;
    cmd: string;
  }) => void;
}

const CATEGORY_OPTIONS: Array<{ value: BuiltInCategory | 'custom'; label: string }> = [
  { value: 'custom', label: 'Lệnh tôi lưu' },
  { value: 'upload', label: 'Tải lên' },
  { value: 'remote', label: 'Xem & xóa trên Git' },
  { value: 'local', label: 'Xem file trên máy' },
  { value: 'video', label: 'Nén / cắt video' },
  { value: 'setup', label: 'Đăng nhập & cài đặt' },
];

export function CommandModal({
  open,
  editingCommand,
  onClose,
  onSave,
}: CommandModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BuiltInCategory | 'custom'>('custom');
  const [ps7, setPs7] = useState('');
  const [cmd, setCmd] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingCommand) {
      setTitle(editingCommand.title);
      setDescription(editingCommand.description);
      setCategory(editingCommand.category);
      setPs7(editingCommand.ps7);
      setCmd(editingCommand.cmd);
      setNote(editingCommand.note ?? '');
    } else {
      setTitle('');
      setDescription('');
      setCategory('custom');
      setPs7('');
      setCmd('');
      setNote('');
    }
    setError('');

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, editingCommand, onClose]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanedTitle = title.trim();
    const cleanedPs7 = ps7.trim();
    const cleanedCmd = cmd.trim();

    if (!cleanedTitle) {
      setError('Vui lòng nhập tên câu lệnh.');
      return;
    }
    if (!cleanedPs7 && !cleanedCmd) {
      setError('Vui lòng nhập ít nhất một lệnh (PowerShell 7 hoặc Windows CMD).');
      return;
    }

    onSave({
      id: editingCommand?.id,
      title: cleanedTitle,
      description: description.trim(),
      note: note.trim(),
      category,
      ps7: cleanedPs7 || cleanedCmd,
      cmd: cleanedCmd || cleanedPs7,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cmd-modal-title"
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Terminal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="cmd-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {editingCommand ? 'Sửa câu lệnh đã lưu' : 'Thêm câu lệnh riêng'}
              </h2>
              <p className="text-xs text-slate-500">
                Có thể dùng biến động: <code className="font-mono text-slate-700">{'{OWNER}'}</code>,{' '}
                <code className="font-mono text-slate-700">{'{REPO}'}</code>,{' '}
                <code className="font-mono text-slate-700">{'{TAG}'}</code>,{' '}
                <code className="font-mono text-slate-700">{'{PS_FOLDER}'}</code>,{' '}
                <code className="font-mono text-slate-700">{'{CMD_FOLDER}'}</code>.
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
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="cmd-title"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Tiêu đề lệnh *
              </label>
              <input
                id="cmd-title"
                type="text"
                autoFocus
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ví dụ: Tải tất cả file .mp4 từ Release về máy"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="cmd-category"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Nhóm lệnh
              </label>
              <select
                id="cmd-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as BuiltInCategory | 'custom')
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="cmd-desc"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Mô tả ngắn
            </label>
            <input
              id="cmd-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Giải thích công dụng ngắn gọn để dễ nhớ khi tìm lại."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="cmd-ps7"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Câu lệnh PowerShell 7
            </label>
            <textarea
              id="cmd-ps7"
              rows={3}
              value={ps7}
              onChange={(e) => {
                setPs7(e.target.value);
                if (error) setError('');
              }}
              placeholder='gh release download {TAG} -R {OWNER}/{REPO} -p "*.mp4" -D "{PS_FOLDER}"'
              className="w-full rounded-lg border border-slate-300 bg-slate-950 px-3 py-2.5 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="cmd-windows"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Câu lệnh Windows CMD (để trống sẽ tự dùng lệnh PowerShell)
            </label>
            <textarea
              id="cmd-windows"
              rows={2}
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              placeholder='gh release download {TAG} -R {OWNER}/{REPO} -p "*.mp4" -D "{CMD_FOLDER}"'
              className="w-full rounded-lg border border-slate-300 bg-slate-950 px-3 py-2.5 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="cmd-note"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Ghi chú nhỏ (không bắt buộc)
            </label>
            <input
              id="cmd-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Lưu ý thêm khi chạy lệnh này..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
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
              {editingCommand ? 'Lưu thay đổi' : 'Lưu câu lệnh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
