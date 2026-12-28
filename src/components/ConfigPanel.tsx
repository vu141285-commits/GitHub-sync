import React, { useState } from 'react';
import { Download, FileUp, FolderPlus, Plus, Save, X } from 'lucide-react';
import { PRESET_FOLDERS } from '../data/commands';
import type { WorkspaceConfig } from '../types';

interface ConfigPanelProps {
  config: WorkspaceConfig;
  savedFolders: string[];
  onConfigChange: (patch: Partial<WorkspaceConfig>) => void;
  onAddFolder: (folder: string) => void;
  onRemoveFolder: (folder: string) => void;
  onExportTxt: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenAddModal: () => void;
}

const THREAD_OPTIONS = [1, 4, 6, 8, 16, 32];

export function ConfigPanel({
  config,
  savedFolders,
  onConfigChange,
  onAddFolder,
  onRemoveFolder,
  onExportTxt,
  onExportJson,
  onImportJson,
  onOpenAddModal,
}: ConfigPanelProps) {
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderValue, setNewFolderValue] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleConfirmFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolderValue.trim();
    if (!cleaned) return;
    onAddFolder(cleaned);
    onConfigChange({ folder: cleaned });
    setNewFolderValue('');
    setAddingFolder(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
    }
    e.target.value = '';
  };

  return (
    <section
      aria-label="Cấu hình câu lệnh nhanh"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
    >
      {/* Hàng 1: Chọn thư mục nhanh & nút thao tác dữ liệu */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-500 mr-1 whitespace-nowrap">
              Chọn nhanh:
            </span>
            {PRESET_FOLDERS.map((preset) => {
              const active = config.folder === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onConfigChange({ folder: preset.value })}
                  className={`px-3.5 py-1.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savedFolders.map((folder) => {
              const active = config.folder === folder;
              return (
                <div
                  key={folder}
                  className={`inline-flex max-w-full items-center rounded-lg border text-sm transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onConfigChange({ folder })}
                    className="min-w-0 max-w-[460px] truncate pl-3 pr-1.5 py-1.5 font-mono text-xs whitespace-nowrap cursor-pointer focus-visible:outline-none"
                    title={folder}
                  >
                    {folder}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder)}
                    aria-label={`Xóa thư mục ${folder}`}
                    className={`pr-2 pl-1 py-1.5 cursor-pointer transition-colors ${
                      active ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {addingFolder ? (
              <form onSubmit={handleConfirmFolder} className="inline-flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newFolderValue}
                  onChange={(e) => setNewFolderValue(e.target.value)}
                  placeholder="Ví dụ: D:\Videos"
                  className="w-48 px-3 py-1.5 text-xs font-mono bg-white border border-blue-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 whitespace-nowrap cursor-pointer"
                >
                  Lưu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingFolder(false);
                    setNewFolderValue('');
                  }}
                  className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Hủy
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingFolder(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Mục khác
              </button>
            )}
          </div>
        </div>

        {/* Nút xuất / nhập / thêm lệnh riêng */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="w-3.5 h-3.5" />
            Tải bản .txt
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Save className="w-3.5 h-3.5" />
            Sao lưu JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <FileUp className="w-3.5 h-3.5" />
            Nhập JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm lệnh riêng
          </button>
        </div>
      </div>

      {/* Đường kẻ mảnh tách phần thông số động */}
      <div className="border-t border-slate-100 pt-4 flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Repo GitHub (user/repo)</span>
            <input
              type="text"
              value={config.repo}
              onChange={(e) => onConfigChange({ repo: e.target.value })}
              placeholder="vu141285-commits/video"
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Tag Release</span>
            <input
              type="text"
              value={config.tag}
              onChange={(e) => onConfigChange({ tag: e.target.value })}
              placeholder="ai"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </label>

          <div className="space-y-1">
            <span className="block text-xs font-medium text-slate-600">
              Số luồng song song (-ThrottleLimit)
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {THREAD_OPTIONS.map((count) => {
                const active = config.threads === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onConfigChange({ threads: count })}
                    className={`px-3 py-1 text-xs font-semibold tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tùy chọn tự động nhúng vào lệnh tải lên */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.sanitizeNames}
              onChange={(e) => onConfigChange({ sanitizeNames: e.target.checked })}
              className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            Đổi tên an toàn
          </label>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.skipOver2GB}
              onChange={(e) => onConfigChange({ skipOver2GB: e.target.checked })}
              className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            Bỏ file ≥ 2GB
          </label>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.clobber}
              onChange={(e) => onConfigChange({ clobber: e.target.checked })}
              className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            Ghi đè (--clobber)
          </label>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.deleteAfterUpload}
              onChange={(e) => onConfigChange({ deleteAfterUpload: e.target.checked })}
              className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            Tự xóa khi xong
          </label>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={config.oneLineMode}
              onChange={(e) => onConfigChange({ oneLineMode: e.target.checked })}
              className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            Gộp 1 dòng
          </label>
        </div>
      </div>
    </section>
  );
}
