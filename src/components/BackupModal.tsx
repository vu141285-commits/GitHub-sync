import { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Download,
  FileDown,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BackupSnapshot, NotebookState } from '../types/commands';
import {
  buildBackupJson,
  copyToClipboard,
  exportBackupJson,
  sanitizeNotebookState,
} from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  state: NotebookState;
  snapshots: BackupSnapshot[];
  onClose: () => void;
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: BackupSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onImportJsonClick: () => void;
  onImportStateFromText: (nextState: NotebookState, sourceLabel: string) => void;
  onExportTxt: () => void;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BackupModal({
  open,
  state,
  snapshots,
  onClose,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onImportJsonClick,
  onImportStateFromText,
  onExportTxt,
  onNotify,
}: BackupModalProps) {
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSnapshotLabel('');
    setCopiedJson(false);
    setShowPasteBox(false);
    setPasteText('');
    setPasteError('');

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSaveSnapshot = () => {
    const label =
      snapshotLabel.trim() ||
      `Sao lưu ${state.params.repo || 'video'} (${state.params.tag || '1.0'})`;
    onCreateSnapshot(label);
    setSnapshotLabel('');
  };

  const handleCopyJson = async () => {
    const ok = await copyToClipboard(buildBackupJson(state));
    if (ok) {
      setCopiedJson(true);
      onNotify('Đã chép toàn bộ mã JSON sao lưu vào clipboard.');
      window.setTimeout(() => setCopiedJson(false), 1800);
    } else {
      onNotify('Không thể tự động chép mã JSON.', 'error');
    }
  };

  const handleRestorePasted = () => {
    if (!pasteText.trim()) {
      setPasteError('Vui lòng dán nội dung JSON sao lưu vào ô trên.');
      return;
    }
    try {
      const parsed: unknown = JSON.parse(pasteText);
      const validated = sanitizeNotebookState(parsed);
      onImportStateFromText(validated, 'mã JSON đã dán');
      setShowPasteBox(false);
      setPasteText('');
      setPasteError('');
      onClose();
    } catch {
      setPasteError('Mã JSON không hợp lệ hoặc bị thiếu ký tự.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Archive className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="backup-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Sao lưu &amp; khôi phục sổ tay
              </h2>
              <p className="text-xs text-slate-500">
                Lưu tối đa 10 bản dự phòng ngay trên trình duyệt, hoặc tải/chép mã JSON cất ra ngoài.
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

        <div className="py-5 border-b border-slate-100">
          <h3 className="text-xs font-semibold text-slate-700">
            Xuất &amp; nhập dữ liệu nhanh
          </h3>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportBackupJson(state);
                onNotify('Đã tải file sao lưu JSON.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tải file .json</span>
            </button>

            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copiedJson ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Đã chép JSON</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>Chép mã JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onImportJsonClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Nhập file .json</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPasteBox((prev) => !prev);
                setPasteError('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showPasteBox
                  ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>Dán mã JSON</span>
            </button>

            <button
              type="button"
              onClick={onExportTxt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Tải bản .txt</span>
            </button>
          </div>

          {showPasteBox && (
            <div className="mt-4 space-y-2.5">
              <label
                htmlFor="paste-backup-json"
                className="block text-xs font-medium text-slate-600"
              >
                Dán nội dung file JSON đã sao lưu trước đó để khôi phục
              </label>
              <textarea
                id="paste-backup-json"
                rows={4}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  if (pasteError) setPasteError('');
                }}
                placeholder='{"app": "GitRelease CMD", "params": { ... }}'
                className="w-full rounded-lg border border-slate-300 bg-slate-950 px-3 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {pasteError && (
                <p className="text-xs font-medium text-red-600">{pasteError}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasteBox(false);
                    setPasteText('');
                    setPasteError('');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Đóng ô dán
                </button>
                <button
                  type="button"
                  onClick={handleRestorePasted}
                  className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Khôi phục từ mã này
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="pt-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-xs font-semibold text-slate-700">
              Bản sao lưu lưu trong trình duyệt ({snapshots.length}/10)
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              Hiện tại: {state.customCommands.length} lệnh riêng · {state.customFolders.length} thư mục riêng · {state.pinnedIds.length} ghim
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveSnapshot();
                }
              }}
              placeholder="Ghi chú ngắn (ví dụ: Trước khi đổi tag 2.0)..."
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tạo bản sao lưu ngay</span>
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {snapshots.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                Chưa có bản sao lưu nào. Nhấn <span className="font-medium text-slate-700">Tạo bản sao lưu ngay</span> để lưu lại cấu hình hiện tại (hệ thống cũng tự tạo bản dự phòng trước khi bạn xóa lệnh riêng hoặc khôi phục).
              </div>
            ) : (
              snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">
                      {snap.label}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                      <span>{formatDateTime(snap.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {snap.state.params.owner}/{snap.state.params.repo} (tag{' '}
                        {snap.state.params.tag})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{snap.state.customCommands.length} lệnh riêng</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreSnapshot(snap);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] whitespace-nowrap"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Khôi phục</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportBackupJson(snap.state, snap.label);
                        onNotify(`Đã tải JSON của "${snap.label}".`);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
                      title="Tải bản sao lưu này (.json)"
                      aria-label="Tải bản sao lưu này (.json)"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      title="Xóa bản sao lưu này"
                      aria-label="Xóa bản sao lưu này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
