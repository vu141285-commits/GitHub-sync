import { useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Pin,
  Trash2,
  WrapText,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/defaultCommands';
import type { CommandItem, ShellType } from '../types/commands';

interface CommandCardProps {
  item: CommandItem;
  commandText: string;
  shell: ShellType;
  isPinned: boolean;
  onCopy: (text: string, label?: string) => Promise<void>;
  onTogglePin: (id: string) => void;
  onEdit?: (item: CommandItem) => void;
  onDelete?: (item: CommandItem) => void;
}

export function CommandCard({
  item,
  commandText,
  shell,
  isPinned,
  onCopy,
  onTogglePin,
  onEdit,
  onDelete,
}: CommandCardProps) {
  const [copied, setCopied] = useState(false);
  const [wrapped, setWrapped] = useState(false);

  const handleCopy = async () => {
    await onCopy(commandText, item.title);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const shellLabel = shell === 'ps7' ? 'PowerShell 7' : 'Windows CMD';

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{CATEGORY_LABELS[item.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{shellLabel}</span>
            {isPinned && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#2563EB]">Đã ghim</span>
              </>
            )}
            {item.isCustom && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700">Lệnh riêng</span>
              </>
            )}
          </div>

          <h3 className="mt-1 text-[16px] font-semibold leading-snug text-slate-900">
            {item.title}
          </h3>

          {item.description && (
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {item.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {commandText.length > 96 && (
            <button
              type="button"
              onClick={() => setWrapped((prev) => !prev)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                wrapped
                  ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
                  : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
              title={wrapped ? 'Thu gọn 1 dòng' : 'Xem đủ nhiều dòng'}
              aria-label={wrapped ? 'Thu gọn 1 dòng' : 'Xem đủ nhiều dòng'}
            >
              <WrapText className="h-4 w-4" />
            </button>
          )}

          {item.isCustom && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              title="Sửa lệnh này"
              aria-label="Sửa lệnh này"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}

          {item.isCustom && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              title="Xóa lệnh này"
              aria-label="Xóa lệnh này"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onTogglePin(item.id)}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isPinned
                ? 'border-blue-200 bg-blue-50 text-[#2563EB] hover:bg-blue-100'
                : 'border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-700'
            }`}
            title={isPinned ? 'Bỏ ghim lệnh' : 'Ghim lên đầu danh sách'}
            aria-label={isPinned ? 'Bỏ ghim lệnh' : 'Ghim lên đầu danh sách'}
          >
            <Pin className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3.5 flex items-stretch overflow-hidden rounded-lg bg-[#0F172A] text-slate-100">
        <div
          className={`cmd-scroll min-w-0 flex-1 px-4 py-3 font-mono text-[13px] leading-relaxed ${
            wrapped
              ? 'whitespace-pre-wrap break-words'
              : 'overflow-x-auto whitespace-nowrap'
          }`}
        >
          <code>{commandText}</code>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`flex shrink-0 items-center gap-1.5 border-l border-slate-800 px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 whitespace-nowrap ${
            copied
              ? 'bg-emerald-600/20 text-emerald-300'
              : 'bg-[#0F172A] text-slate-200 hover:bg-slate-800 hover:text-white'
          }`}
          aria-label={`Sao chép lệnh ${item.title}`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đã chép</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chép</span>
            </>
          )}
        </button>
      </div>

      {item.note && (
        <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
          {item.note}
        </p>
      )}
    </article>
  );
}
