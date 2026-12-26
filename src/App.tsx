import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Archive,
  Check,
  Copy,
  FileDown,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { BackupModal } from './components/BackupModal';
import { CommandCard } from './components/CommandCard';
import { CommandModal } from './components/CommandModal';
import { FolderModal } from './components/FolderModal';
import {
  CATEGORY_LIST,
  DEFAULT_COMMANDS,
  DEFAULT_QUICK_FOLDERS,
  normalizeFolderCompare,
  renderCommandText,
} from './data/defaultCommands';
import type {
  BackupSnapshot,
  BuiltInCategory,
  CommandItem,
  FilterCategory,
  NotebookState,
  QuickFolder,
  ShellType,
} from './types/commands';
import {
  copyToClipboard,
  createSnapshot,
  exportCheatsheetTxt,
  loadBackupSnapshots,
  loadNotebookState,
  prependSnapshot,
  sanitizeNotebookState,
  saveBackupSnapshots,
  saveNotebookState,
} from './utils/storage';

const BUILT_IN_BASE_FOLDERS = DEFAULT_QUICK_FOLDERS.filter((f) => !f.isCustom);

interface ToastState {
  message: string;
  tone: 'neutral' | 'error';
  id: number;
}

export default function App() {
  const [state, setState] = useState<NotebookState>(() => loadNotebookState());
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>(() =>
    loadBackupSnapshots(),
  );
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [commandModalOpen, setCommandModalOpen] = useState(false);
  const [editingCommand, setEditingCommand] = useState<CommandItem | null>(null);
  const [pendingDeleteCommand, setPendingDeleteCommand] =
    useState<CommandItem | null>(null);
  const [headerCopied, setHeaderCopied] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveNotebookState(state);
  }, [state]);

  useEffect(() => {
    saveBackupSnapshots(snapshots);
  }, [snapshots]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'neutral' | 'error' = 'neutral') => {
      const id = Date.now();
      setToast({ message, tone, id });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 2600);
    },
    [],
  );

  const allCommands = useMemo<CommandItem[]>(
    () => [...DEFAULT_COMMANDS, ...state.customCommands],
    [state.customCommands],
  );

  const allFolders = useMemo<QuickFolder[]>(
    () => [...BUILT_IN_BASE_FOLDERS, ...state.customFolders],
    [state.customFolders],
  );

  const pinnedSet = useMemo(() => new Set(state.pinnedIds), [state.pinnedIds]);

  const categoryCounts = useMemo<Record<FilterCategory, number>>(() => {
    const counts: Record<FilterCategory, number> = {
      all: allCommands.length,
      upload: 0,
      remote: 0,
      local: 0,
      video: 0,
      setup: 0,
      custom: state.customCommands.length,
    };

    for (const cmd of allCommands) {
      if (cmd.category !== 'custom') {
        counts[cmd.category] += 1;
      }
    }
    return counts;
  }, [allCommands, state.customCommands.length]);

  const filteredCommands = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matched = allCommands.filter((item) => {
      if (activeCategory === 'custom') {
        if (!item.isCustom) return false;
      } else if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }

      if (!query) return true;

      const rendered = renderCommandText(item, state.shell, state.params);
      const haystack = [
        item.title,
        item.description,
        item.note ?? '',
        rendered,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    const pinned: CommandItem[] = [];
    const regular: CommandItem[] = [];
    for (const item of matched) {
      if (pinnedSet.has(item.id)) {
        pinned.push(item);
      } else {
        regular.push(item);
      }
    }
    return [...pinned, ...regular];
  }, [allCommands, activeCategory, searchQuery, state.shell, state.params, pinnedSet]);

  const handleCopy = useCallback(
    async (text: string, label?: string) => {
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast(label ? `Đã chép: ${label}` : 'Đã chép câu lệnh vào clipboard.');
      } else {
        showToast('Không thể tự động chép. Hãy chọn và nhấn Ctrl+C.', 'error');
      }
    },
    [showToast],
  );

  const handleCopyQuickUploadDelete = useCallback(async () => {
    const target =
      DEFAULT_COMMANDS.find((c) => c.id === 'upload-clobber-delete') ??
      DEFAULT_COMMANDS[0];
    const rendered = renderCommandText(target, state.shell, state.params);
    await handleCopy(rendered, 'Lệnh up + ghi đè + xóa');
    setHeaderCopied(true);
    window.setTimeout(() => setHeaderCopied(false), 1800);
  }, [handleCopy, state.shell, state.params]);

  const updateParam = useCallback(
    (key: keyof NotebookState['params'], value: string) => {
      setState((prev) => ({
        ...prev,
        params: {
          ...prev.params,
          [key]: value,
        },
      }));
    },
    [],
  );

  const handleSetShell = useCallback((shell: ShellType) => {
    setState((prev) => ({ ...prev, shell }));
  }, []);

  const handleSelectFolder = useCallback((folderPath: string) => {
    setState((prev) => ({
      ...prev,
      params: { ...prev.params, folder: folderPath },
    }));
  }, []);

  const handleAddCustomFolder = useCallback(
    (path: string, label: string) => {
      const normalized = normalizeFolderCompare(path);
      setState((prev) => {
        const existsInBuiltIn = BUILT_IN_BASE_FOLDERS.some(
          (f) => normalizeFolderCompare(f.path) === normalized,
        );
        const existsInCustom = prev.customFolders.some(
          (f) => normalizeFolderCompare(f.path) === normalized,
        );

        const nextCustomFolders =
          existsInBuiltIn || existsInCustom
            ? prev.customFolders
            : [
                ...prev.customFolders,
                {
                  id: `folder-${Date.now()}`,
                  label,
                  path,
                  isCustom: true,
                },
              ];

        return {
          ...prev,
          customFolders: nextCustomFolders,
          params: { ...prev.params, folder: path },
        };
      });
      showToast(`Đã áp dụng thư mục: ${label}`);
    },
    [showToast],
  );

  const handleRemoveCustomFolder = useCallback(
    (folder: QuickFolder) => {
      setState((prev) => ({
        ...prev,
        customFolders: prev.customFolders.filter((f) => f.id !== folder.id),
      }));
      showToast(`Đã xóa nút nhanh: ${folder.label}`);
    },
    [showToast],
  );

  const handleTogglePin = useCallback((id: string) => {
    setState((prev) => {
      const exists = prev.pinnedIds.includes(id);
      return {
        ...prev,
        pinnedIds: exists
          ? prev.pinnedIds.filter((pid) => pid !== id)
          : [id, ...prev.pinnedIds],
      };
    });
  }, []);

  const handleSaveCustomCommand = useCallback(
    (payload: {
      id?: string;
      title: string;
      description: string;
      note: string;
      category: BuiltInCategory | 'custom';
      ps7: string;
      cmd: string;
    }) => {
      if (payload.id) {
        setState((prev) => ({
          ...prev,
          customCommands: prev.customCommands.map((c) =>
            c.id === payload.id
              ? {
                  ...c,
                  title: payload.title,
                  description: payload.description,
                  note: payload.note || undefined,
                  category: payload.category,
                  ps7: payload.ps7,
                  cmd: payload.cmd,
                }
              : c,
          ),
        }));
        showToast('Đã cập nhật câu lệnh.');
      } else {
        const newCmd: CommandItem = {
          id: `custom-${Date.now()}`,
          title: payload.title,
          description: payload.description,
          note: payload.note || undefined,
          category: payload.category,
          ps7: payload.ps7,
          cmd: payload.cmd,
          isCustom: true,
        };
        setState((prev) => ({
          ...prev,
          customCommands: [newCmd, ...prev.customCommands],
        }));
        showToast('Đã lưu câu lệnh riêng mới.');
      }
      setEditingCommand(null);
    },
    [showToast],
  );

  const handleCreateSnapshot = useCallback(
    (label: string) => {
      const snap = createSnapshot(state, label);
      setSnapshots((prev) => prependSnapshot(prev, snap));
      showToast(`Đã tạo bản sao lưu: ${snap.label}`);
    },
    [state, showToast],
  );

  const handleRestoreSnapshot = useCallback(
    (snapshot: BackupSnapshot) => {
      const safety = createSnapshot(state, 'Tự lưu trước khi khôi phục');
      setSnapshots((prev) => prependSnapshot(prev, safety));
      setState(sanitizeNotebookState(snapshot.state));
      showToast(`Đã khôi phục bản sao lưu: ${snapshot.label}`);
    },
    [state, showToast],
  );

  const handleDeleteSnapshot = useCallback(
    (id: string) => {
      setSnapshots((prev) => prev.filter((s) => s.id !== id));
      showToast('Đã xóa bản sao lưu.');
    },
    [showToast],
  );

  const handleImportStateFromText = useCallback(
    (nextState: NotebookState, sourceLabel: string) => {
      const safety = createSnapshot(state, 'Tự lưu trước khi nhập JSON');
      setSnapshots((prev) => prependSnapshot(prev, safety));
      setState(nextState);
      showToast(`Đã khôi phục dữ liệu từ ${sourceLabel}.`);
    },
    [state, showToast],
  );

  const confirmDeleteCustomCommand = useCallback(() => {
    if (!pendingDeleteCommand) return;
    const id = pendingDeleteCommand.id;
    const title = pendingDeleteCommand.title;
    const safety = createSnapshot(state, `Tự lưu trước khi xóa: ${title}`);
    setSnapshots((prev) => prependSnapshot(prev, safety));
    setState((prev) => ({
      ...prev,
      customCommands: prev.customCommands.filter((c) => c.id !== id),
      pinnedIds: prev.pinnedIds.filter((pid) => pid !== id),
    }));
    setPendingDeleteCommand(null);
    showToast('Đã xóa câu lệnh riêng (đã tự tạo bản dự phòng).');
  }, [pendingDeleteCommand, state, showToast]);

  const handleExportTxt = useCallback(() => {
    exportCheatsheetTxt(allCommands, state.shell, state.params);
    showToast('Đã tải bản .txt đầy đủ câu lệnh.');
  }, [allCommands, state.shell, state.params, showToast]);

  const handleImportJsonClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImportJsonChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        const parsed: unknown = JSON.parse(text);
        const validated = sanitizeNotebookState(parsed);
        handleImportStateFromText(validated, file.name);
        setBackupModalOpen(false);
      } catch {
        showToast('File JSON không hợp lệ hoặc bị lỗi định dạng.', 'error');
      }
    },
    [handleImportStateFromText, showToast],
  );

  const activeFolderNormalized = normalizeFolderCompare(state.params.folder);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-6 px-5 sm:px-8">
          <a
            href="#top"
            className="text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            GitRelease CMD
          </a>

          <button
            type="button"
            onClick={handleCopyQuickUploadDelete}
            className="flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0"
          >
            {headerCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Đã chép lệnh</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chép lệnh up + ghi đè + xóa</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main
        id="top"
        className="mx-auto max-w-[1160px] px-5 pb-16 pt-10 sm:px-8 sm:pt-12"
      >
        <section className="max-w-3xl">
          <h1
            className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[36px]"
            style={{ textWrap: 'balance' }}
          >
            Sổ tay câu lệnh GitHub Releases cho PC Windows
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600 sm:text-base">
            Tra cứu, sao chép và tự lưu các câu lệnh PowerShell 7 &amp; CMD thường
            dùng trên máy của bạn — đồng bộ sẵn repo, tag và thư mục.
          </p>
        </section>

        <section
          aria-label="Tham số đồng bộ toàn sổ tay"
          className="mt-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">
                Tham số đang áp dụng cho toàn bộ sổ tay
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                Đổi repo, tag hoặc thư mục tại đây — mọi câu lệnh bên dưới tự động
                cập nhật theo.
              </p>
            </div>

            <div
              className="inline-flex shrink-0 items-center self-start rounded-lg bg-slate-100 p-1"
              role="group"
              aria-label="Chọn loại dòng lệnh Windows"
            >
              <button
                type="button"
                onClick={() => handleSetShell('ps7')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  state.shell === 'ps7'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                PowerShell 7
              </button>
              <button
                type="button"
                onClick={() => handleSetShell('cmd')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  state.shell === 'cmd'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Windows CMD
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <label
                htmlFor="param-owner"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Owner
              </label>
              <input
                id="param-owner"
                type="text"
                value={state.params.owner}
                onChange={(e) => updateParam('owner', e.target.value)}
                placeholder="ten-tai-khoan"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="param-repo"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Repository
              </label>
              <input
                id="param-repo"
                type="text"
                value={state.params.repo}
                onChange={(e) => updateParam('repo', e.target.value)}
                placeholder="video"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="param-tag"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Tag Release
              </label>
              <input
                id="param-tag"
                type="text"
                value={state.params.tag}
                onChange={(e) => updateParam('tag', e.target.value)}
                placeholder="1.0"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="lg:col-span-5">
              <label
                htmlFor="param-folder"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Thư mục video trên PC
              </label>
              <input
                id="param-folder"
                type="text"
                value={state.params.folder}
                onChange={(e) => updateParam('folder', e.target.value)}
                placeholder="%USERPROFILE%\Documents"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-medium text-slate-500 whitespace-nowrap">
                Chọn nhanh:
              </span>

              {allFolders.map((folder) => {
                const isActive =
                  activeFolderNormalized === normalizeFolderCompare(folder.path);

                return (
                  <div
                    key={folder.id}
                    className={`group inline-flex items-center overflow-hidden rounded-lg border transition-colors ${
                      isActive
                        ? 'border-[#0F172A] bg-[#0F172A] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectFolder(folder.path)}
                      className="px-3 py-1.5 text-xs font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                      title={folder.path}
                    >
                      {folder.label}
                    </button>
                    {folder.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomFolder(folder)}
                        className={`pr-2 pl-0.5 py-1.5 transition-colors focus-visible:outline-none ${
                          isActive
                            ? 'text-slate-300 hover:text-white'
                            : 'text-slate-400 hover:text-red-600'
                        }`}
                        title={`Xóa nút ${folder.label}`}
                        aria-label={`Xóa nút ${folder.label}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setFolderModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-blue-300 bg-blue-50/40 px-3 py-1.5 text-xs font-medium text-[#2563EB] transition-colors hover:border-blue-400 hover:bg-blue-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mục khác</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportTxt}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Tải bản .txt</span>
              </button>

              <button
                type="button"
                onClick={() => setBackupModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Archive className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>
                  Sao lưu JSON
                  {snapshots.length > 0 ? ` (${snapshots.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={handleImportJsonClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Nhập JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportJsonChange}
              />

              <button
                type="button"
                onClick={() => {
                  setEditingCommand(null);
                  setCommandModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm lệnh riêng</span>
              </button>
            </div>
          </div>
        </section>

        <section className="mt-8" aria-label="Danh sách câu lệnh">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Chọn nhóm lệnh
            </h2>

            <div className="relative w-full sm:w-80">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm lệnh (ví dụ: xóa, 2GB, nén)..."
                aria-label="Tìm kiếm câu lệnh"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {CATEGORY_LIST.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`tabular-nums text-xs ${
                      isActive ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {categoryCounts[cat.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 space-y-4">
            {filteredCommands.length > 0 ? (
              filteredCommands.map((item) => (
                <CommandCard
                  key={item.id}
                  item={item}
                  commandText={renderCommandText(item, state.shell, state.params)}
                  shell={state.shell}
                  isPinned={pinnedSet.has(item.id)}
                  onCopy={handleCopy}
                  onTogglePin={handleTogglePin}
                  onEdit={
                    item.isCustom
                      ? (cmdItem) => {
                          setEditingCommand(cmdItem);
                          setCommandModalOpen(true);
                        }
                      : undefined
                  }
                  onDelete={
                    item.isCustom
                      ? (cmdItem) => setPendingDeleteCommand(cmdItem)
                      : undefined
                  }
                />
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-800">
                  {activeCategory === 'custom' && !searchQuery.trim()
                    ? 'Bạn chưa lưu câu lệnh riêng nào.'
                    : 'Không tìm thấy câu lệnh phù hợp.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {activeCategory === 'custom' && !searchQuery.trim()
                    ? 'Nhấn "+ Thêm lệnh riêng" để tự tạo câu lệnh PowerShell hoặc CMD lưu vào trình duyệt.'
                    : 'Thử từ khóa khác ngắn gọn hơn hoặc chuyển về nhóm Tất cả.'}
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  {activeCategory === 'custom' && !searchQuery.trim() ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCommand(null);
                        setCommandModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thêm lệnh riêng đầu tiên</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveCategory('all');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Xem tất cả lệnh
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-[1160px] flex-col items-start justify-between gap-2 px-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-8">
          <span>
            Dữ liệu tham số, thư mục nhanh, lệnh đã ghim và lệnh riêng tự lưu cục
            bộ trên trình duyệt này.
          </span>
          <span className="tabular-nums">
            {state.params.owner || 'owner'}/{state.params.repo || 'repo'} · Tag{' '}
            {state.params.tag || '1.0'}
          </span>
        </div>
      </footer>

      <FolderModal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        onSave={handleAddCustomFolder}
      />

      <BackupModal
        open={backupModalOpen}
        state={state}
        snapshots={snapshots}
        onClose={() => setBackupModalOpen(false)}
        onCreateSnapshot={handleCreateSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onImportJsonClick={handleImportJsonClick}
        onImportStateFromText={handleImportStateFromText}
        onExportTxt={handleExportTxt}
        onNotify={showToast}
      />

      <CommandModal
        open={commandModalOpen}
        editingCommand={editingCommand}
        onClose={() => {
          setCommandModalOpen(false);
          setEditingCommand(null);
        }}
        onSave={handleSaveCustomCommand}
      />

      {pendingDeleteCommand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          onClick={() => setPendingDeleteCommand(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-cmd-title"
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-cmd-title"
              className="text-base font-semibold text-slate-900"
            >
              Xóa câu lệnh đã lưu?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Bạn chắc chắn muốn xóa{' '}
              <span className="font-medium text-slate-900">
                {pendingDeleteCommand.title}
              </span>
              ? Hành động này không thể hoàn tác.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteCommand(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirmDeleteCustomCommand}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700"
              >
                Xóa lệnh
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-toast-in fixed bottom-5 right-5 z-50 max-w-sm rounded-lg px-4 py-2.5 text-xs font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'bg-red-700 text-white'
              : 'bg-[#0F172A] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
