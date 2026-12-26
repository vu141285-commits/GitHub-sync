import { useState } from 'react';
import { Check, Copy, Pencil, Pin, Trash2, WrapText } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/commands';
import type { CommandItem } from '../types';
import { copyToClipboard } from '../utils/clipboard';

interface CommandCardProps {
  item: CommandItem;
  commandText: string;
  isPinned: boolean;
  onTogglePin: (id: string) => void;
  onEdit?: (item: CommandItem) => void;
  onDelete?: (id: string) => void;
  onCopied?: (title: string) => void;
}

export function CommandCard({
  item,
  commandText,
  isPinned,
  onTogglePin,
  onEdit,
  onDelete,
  onCopied,
}: CommandCardProps) {
  const [copied, setCopied] = useState(false);
  const [wrapped, setWrapped] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(commandText);
    if (ok) {
      setCopied(true);
      onCopied?.(item.title);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 transition-colors hover:border-slate-300">
      {/* Header: unboxed metadata + title + action buttons */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span>{CATEGORY_LABELS[item.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{item.shell}</span>
            {item.isCustom && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-700 font-medium">Lệnh riêng</span>
              </>
            )}
            {isPinned && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-blue-700 font-medium">Đã ghim</span>
              </>
            )}
          </div>
          <h3 className="text-base font-semibold text-slate-900 leading-snug">
            {item.title}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed max-w-[75ch]">
            {item.description}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setWrapped((prev) => !prev)}
            title={wrapped ? 'Chuyển sang cuộn ngang' : 'Xuống dòng tự động'}
            aria-label={wrapped ? 'Chuyển sang cuộn ngang' : 'Xuống dòng tự động'}
            className={`p-2 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              wrapped
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <WrapText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onTogglePin(item.id)}
            title={isPinned ? 'Bỏ ghim lệnh' : 'Ghim lên đầu'}
            aria-label={isPinned ? 'Bỏ ghim lệnh' : 'Ghim lên đầu'}
            className={`p-2 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              isPinned
                ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Pin className="w-4 h-4" />
          </button>

          {item.isCustom && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(item)}
              title="Sửa lệnh"
              aria-label="Sửa lệnh"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}

          {item.isCustom && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              title="Xóa lệnh"
              aria-label="Xóa lệnh"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Code Block */}
      <div className="relative flex items-stretch bg-slate-900 rounded-lg overflow-hidden">
        <pre
          className={`code-scroll flex-1 m-0 px-4 py-3.5 text-[13px] leading-relaxed font-mono text-slate-100 select-all ${
            wrapped ? 'whitespace-pre-wrap break-all' : 'overflow-x-auto whitespace-pre'
          }`}
        >
          <code>{commandText}</code>
        </pre>

        <div className="flex items-start p-2 bg-slate-900/95 border-l border-slate-800 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Đã chép
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Chép
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional practical tip */}
      {item.note && (
        <p className="text-xs text-slate-500 leading-relaxed">
          {item.note}
        </p>
      )}
    </article>
  );
}
