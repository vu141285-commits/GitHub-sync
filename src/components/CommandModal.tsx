import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/commands';
import type { CommandItem, ShellType } from '../types';

interface CommandModalProps {
  open: boolean;
  editingItem: CommandItem | null;
  onClose: () => void;
  onSave: (item: CommandItem) => void;
}

const SHELL_OPTIONS: ShellType[] = ['PowerShell 7', 'PowerShell', 'CMD', 'FFmpeg'];
const PLACEHOLDERS = [
  { token: '{{FOLDER}}', label: 'Thư mục' },
  { token: '{{REPO}}', label: 'Repo' },
  { token: '{{TAG}}', label: 'Tag' },
  { token: '{{THREADS}}', label: 'Số luồng' },
];

export function CommandModal({ open, editingItem, onClose, onSave }: CommandModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<CommandItem['category']>('upload');
  const [shell, setShell] = useState<ShellType>('PowerShell 7');
  const [template, setTemplate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setTitle(editingItem.title);
      setDescription(editingItem.description);
      setNote(editingItem.note ?? '');
      setCategory(editingItem.category);
      setShell(editingItem.shell);
      setTemplate(editingItem.template ?? '');
    } else {
      setTitle('');
      setDescription('');
      setNote('');
      setCategory('upload');
      setShell('PowerShell 7');
      setTemplate(
        'gh release upload {{TAG}} "{{FOLDER}}\\ten-file.mp4" -R {{REPO}} --clobber'
      );
    }
    setError('');
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const insertToken = (token: string) => {
    setTemplate((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề câu lệnh.');
      return;
    }
    if (!template.trim()) {
      setError('Vui lòng nhập nội dung câu lệnh.');
      return;
    }

    onSave({
      id: editingItem?.id ?? `custom-${Date.now()}`,
      title: title.trim(),
      description: description.trim() || 'Câu lệnh do bạn tự lưu.',
      note: note.trim() || undefined,
      category,
      shell,
      template: template.trim(),
      isCustom: true,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="modal-title" className="text-base font-semibold text-slate-900">
            {editingItem ? 'Sửa câu lệnh riêng' : 'Thêm câu lệnh riêng'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Tiêu đề</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Upload 4 luồng thư mục phim"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Nhóm lệnh</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommandItem['category'])}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Môi trường chạy</span>
              <select
                value={shell}
                onChange={(e) => setShell(e.target.value as ShellType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {SHELL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">Nội dung câu lệnh</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500">Chèn biến:</span>
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p.token}
                    type="button"
                    onClick={() => insertToken(p.token)}
                    className="px-2 py-0.5 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={5}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              spellCheck={false}
              className="w-full px-3.5 py-2.5 text-[13px] font-mono bg-slate-900 text-slate-100 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Mô tả ngắn</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Công dụng của câu lệnh này..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Ghi chú (không bắt buộc)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Chỉ chạy trên PowerShell 7..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              {editingItem ? 'Lưu thay đổi' : 'Lưu câu lệnh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
