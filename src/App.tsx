import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Search, X } from 'lucide-react';
import { CommandCard } from './components/CommandCard';
import { CommandModal } from './components/CommandModal';
import { ConfigPanel } from './components/ConfigPanel';
import { ErrorGuide } from './components/ErrorGuide';
import {
  BUILTIN_COMMANDS,
  CATEGORIES,
  DEFAULT_CONFIG,
  DEFAULT_FOLDER,
  DEFAULT_PINNED_IDS,
  resolveCommandText,
} from './data/commands';
import type {
  CommandCategory,
  CommandItem,
  SavedState,
  WorkspaceConfig,
} from './types';
import { copyToClipboard, downloadTextFile } from './utils/clipboard';

const PREV_STORAGE_KEY = 'gitrelease-cmd-state-v1';
const STORAGE_KEY = 'gitrelease-cmd-state-v2';

const DEFAULT_SAVED_FOLDERS = [DEFAULT_FOLDER, 'D:\\Videos'];

function ensureSavedFolders(folders: unknown): string[] {
  const valid = Array.isArray(folders)
    ? folders.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : [];
  const merged = [DEFAULT_FOLDER, ...valid];
  if (!merged.includes('D:\\Videos')) {
    merged.push('D:\\Videos');
  }
  return Array.from(new Set(merged));
}

function loadInitialState(): SavedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      return {
        config: { ...DEFAULT_CONFIG, ...(parsed.config ?? {}) },
        savedFolders: Array.isArray(parsed.savedFolders)
          ? parsed.savedFolders.filter((s): s is string => typeof s === 'string')
          : DEFAULT_SAVED_FOLDERS,
        pinnedIds: Array.isArray(parsed.pinnedIds)
          ? parsed.pinnedIds
          : DEFAULT_PINNED_IDS,
        customCommands: Array.isArray(parsed.customCommands)
          ? parsed.customCommands
          : [],
      };
    }

    // Preserve custom commands, pins, and folders from v1 while applying the updated default config.
    const prevRaw = window.localStorage.getItem(PREV_STORAGE_KEY);
    if (prevRaw) {
      const prev = JSON.parse(prevRaw) as Partial<SavedState>;
      return {
        config: { ...DEFAULT_CONFIG },
        savedFolders: ensureSavedFolders(prev.savedFolders),
        pinnedIds: Array.isArray(prev.pinnedIds)
          ? prev.pinnedIds
          : DEFAULT_PINNED_IDS,
        customCommands: Array.isArray(prev.customCommands)
          ? prev.customCommands
          : [],
      };
    }
  } catch {
    // Ignore storage errors
  }

  return {
    config: DEFAULT_CONFIG,
    savedFolders: DEFAULT_SAVED_FOLDERS,
    pinnedIds: DEFAULT_PINNED_IDS,
    customCommands: [],
  };
}

export default function App() {
  const [initial] = useState<SavedState>(() => loadInitialState());
  const [config, setConfig] = useState<WorkspaceConfig>(initial.config);
  const [savedFolders, setSavedFolders] = useState<string[]>(initial.savedFolders);
  const [pinnedIds, setPinnedIds] = useState<string[]>(initial.pinnedIds);
  const [customCommands, setCustomCommands] = useState<CommandItem[]>(
    initial.customCommands
  );

  const [activeCategory, setActiveCategory] = useState<CommandCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CommandItem | null>(null);
  const [headerCopied, setHeaderCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  };

  useEffect(() => {
    try {
      const state: SavedState = {
        config,
        savedFolders,
        pinnedIds,
        customCommands,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [config, savedFolders, pinnedIds, customCommands]);

  const allCommands = useMemo(() => {
    return [...customCommands, ...BUILTIN_COMMANDS];
  }, [customCommands]);

  const resolvedCommands = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allCommands) {
      map.set(item.id, resolveCommandText(item, config));
    }
    return map;
  }, [allCommands, config]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CommandCategory, number> = {
      all: allCommands.length,
      upload: 0,
      remote: 0,
      local: 0,
      media: 0,
      setup: 0,
      custom: customCommands.length,
    };
    for (const item of allCommands) {
      counts[item.category] += 1;
    }
    return counts;
  }, [allCommands, customCommands.length]);

  const filteredCommands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allCommands.filter((item) => {
      if (activeCategory === 'custom' && !item.isCustom) return false;
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'custom' &&
        item.category !== activeCategory
      ) {
        return false;
      }
      if (!q) return true;
      const code = resolvedCommands.get(item.id) ?? '';
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.note ?? '').toLowerCase().includes(q) ||
        item.shell.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      const aPinned = pinnedIds.includes(a.id) ? 1 : 0;
      const bPinned = pinnedIds.includes(b.id) ? 1 : 0;
      return bPinned - aPinned;
    });
  }, [allCommands, activeCategory, searchQuery, pinnedIds, resolvedCommands]);

  const primaryCommandText = useMemo(() => {
    const primary = BUILTIN_COMMANDS[0];
    return resolveCommandText(primary, config);
  }, [config]);

  const handleCopyPrimary = async () => {
    const ok = await copyToClipboard(primaryCommandText);
    if (ok) {
      setHeaderCopied(true);
      showToast(
        `Đã chép lệnh ${config.threads > 1 ? `${config.threads} luồng` : 'tuần tự'}${config.deleteAfterUpload ? ' + xóa file sau khi up' : ''}.`
      );
      window.setTimeout(() => setHeaderCopied(false), 1800);
    }
  };

  const handleConfigChange = (patch: Partial<WorkspaceConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleAddFolder = (folder: string) => {
    setSavedFolders((prev) => (prev.includes(folder) ? prev : [...prev, folder]));
  };

  const handleRemoveFolder = (folder: string) => {
    setSavedFolders((prev) => prev.filter((item) => item !== folder));
  };

  const handleTogglePin = (id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveCustom = (item: CommandItem) => {
    setCustomCommands((prev) => {
      const exists = prev.some((c) => c.id === item.id);
      if (exists) {
        return prev.map((c) => (c.id === item.id ? item : c));
      }
      return [item, ...prev];
    });
    showToast(editingItem ? 'Đã cập nhật câu lệnh.' : 'Đã lưu câu lệnh riêng mới.');
    setEditingItem(null);
  };

  const handleDeleteCustom = (id: string) => {
    setCustomCommands((prev) => prev.filter((c) => c.id !== id));
    setPinnedIds((prev) => prev.filter((item) => item !== id));
    showToast('Đã xóa câu lệnh riêng.');
  };

  const handleExportTxt = () => {
    const sections = allCommands.map((item, idx) => {
      const code = resolvedCommands.get(item.id) ?? '';
      return `${idx + 1}. ${item.title} [${item.shell}]\n${item.description}\n${code}\n`;
    });
    const content = `GitRelease CMD — Sổ tay câu lệnh\nRepo: ${config.repo} | Tag: ${config.tag} | Thư mục: ${config.folder} | Số luồng: ${config.threads}\n${'='.repeat(60)}\n\n${sections.join('\n' + '-'.repeat(60) + '\n\n')}`;
    downloadTextFile('gitrelease-cmd-so-tay.txt', content);
    showToast('Đã tải bản .txt.');
  };

  const handleExportJson = () => {
    const payload: SavedState = {
      config,
      savedFolders,
      pinnedIds,
      customCommands,
    };
    downloadTextFile(
      'gitrelease-cmd-backup.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    showToast('Đã tải file sao lưu JSON.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SavedState>;
      if (parsed.config && typeof parsed.config === 'object') {
        setConfig((prev) => ({ ...prev, ...parsed.config }));
      }
      if (Array.isArray(parsed.savedFolders)) {
        setSavedFolders(parsed.savedFolders.filter((s) => typeof s === 'string'));
      }
      if (Array.isArray(parsed.pinnedIds)) {
        setPinnedIds(parsed.pinnedIds.filter((s) => typeof s === 'string'));
      }
      if (Array.isArray(parsed.customCommands)) {
        const valid = parsed.customCommands.filter(
          (c): c is CommandItem =>
            Boolean(c && typeof c.id === 'string' && typeof c.title === 'string')
        );
        setCustomCommands(valid.map((c) => ({ ...c, isCustom: true })));
      }
      showToast('Đã nhập dữ liệu từ file JSON.');
    } catch {
      showToast('File JSON không hợp lệ.');
    }
  };

  const jumpToCategory = (category: CommandCategory) => {
    setActiveCategory(category);
    const el = document.getElementById('danh-sach-lenh');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const primaryBtnLabel =
    config.threads > 1
      ? `Chép lệnh ${config.threads} luồng${config.deleteAfterUpload ? ' + xóa' : ''}`
      : `Chép lệnh upload${config.deleteAfterUpload ? ' + xóa' : ''}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9] text-slate-900">
      {/* Top Bar Contract: 3 zones (Brand · Nav links · 1 Primary CTA) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveCategory('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            GitRelease CMD
          </a>

          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => jumpToCategory('all')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => jumpToCategory('upload')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tải lên
            </button>
            <button
              type="button"
              onClick={() => jumpToCategory('remote')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Trên Git
            </button>
            <button
              type="button"
              onClick={() => jumpToCategory('media')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Video &amp; Nén
            </button>
          </nav>

          <button
            type="button"
            onClick={handleCopyPrimary}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
              headerCopied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {headerCopied ? (
              <>
                <Check className="w-4 h-4" />
                Đã chép lệnh
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                {primaryBtnLabel}
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-[1140px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        <ConfigPanel
          config={config}
          savedFolders={savedFolders}
          onConfigChange={handleConfigChange}
          onAddFolder={handleAddFolder}
          onRemoveFolder={handleRemoveFolder}
          onExportTxt={handleExportTxt}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onOpenAddModal={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
        />

        <ErrorGuide />

        {/* Filter Bar + Search */}
        <section id="danh-sach-lenh" className="space-y-4 pt-2 scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h1 className="text-lg font-semibold text-slate-900">
              Chọn nhóm lệnh
            </h1>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm lệnh (ví dụ: 6 luồng, xóa, 2GB, nén)..."
                aria-label="Tìm câu lệnh"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Nhóm câu lệnh"
            className="flex flex-wrap items-center gap-2"
          >
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {categoryCounts[cat.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Command Cards List */}
          {filteredCommands.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-medium text-slate-900">
                {activeCategory === 'custom' && !searchQuery
                  ? 'Bạn chưa lưu lệnh riêng nào'
                  : 'Không tìm thấy câu lệnh phù hợp'}
              </p>
              <p className="text-sm text-slate-500">
                {activeCategory === 'custom' && !searchQuery
                  ? 'Thêm câu lệnh thường dùng của riêng bạn để sao chép nhanh lần sau.'
                  : 'Thử xóa bộ lọc hoặc tìm bằng từ khóa khác.'}
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                {activeCategory === 'custom' && !searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(null);
                      setModalOpen(true);
                    }}
                    className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                  >
                    Thêm lệnh riêng đầu tiên
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('all');
                    }}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Xem tất cả lệnh
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCommands.map((item) => (
                <CommandCard
                  key={item.id}
                  item={item}
                  commandText={resolvedCommands.get(item.id) ?? ''}
                  isPinned={pinnedIds.includes(item.id)}
                  onTogglePin={handleTogglePin}
                  onEdit={
                    item.isCustom
                      ? (target) => {
                          setEditingItem(target);
                          setModalOpen(true);
                        }
                      : undefined
                  }
                  onDelete={item.isCustom ? handleDeleteCustom : undefined}
                  onCopied={() => showToast(`Đã chép: ${item.title}`)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-10">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>GitRelease CMD — Dữ liệu lưu trực tiếp trên trình duyệt của bạn.</span>
          <button
            type="button"
            onClick={() => {
              setConfig(DEFAULT_CONFIG);
              showToast('Đã khôi phục cấu hình mặc định.');
            }}
            className="text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
          >
            Đặt lại thông số mặc định
          </button>
        </div>
      </footer>

      <CommandModal
        open={modalOpen}
        editingItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveCustom}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
