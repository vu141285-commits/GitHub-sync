import {
  DEFAULT_COMMANDS,
  DEFAULT_PARAMS,
  DEFAULT_QUICK_FOLDERS,
  CATEGORY_LABELS,
  renderCommandText,
} from '../data/defaultCommands';
import type {
  BackupSnapshot,
  CommandItem,
  NotebookState,
  QuickFolder,
  ReleaseParams,
  ShellType,
} from '../types/commands';

const STORAGE_KEY = 'gitrelease_cmd_state_v1';
const BACKUPS_KEY = 'gitrelease_cmd_backups_v1';
const MAX_BACKUPS = 10;

const DEFAULT_PINNED_IDS = DEFAULT_COMMANDS.filter((c) => c.defaultPinned).map(
  (c) => c.id,
);

const BUILT_IN_CATEGORIES = new Set([
  'upload',
  'remote',
  'local',
  'video',
  'setup',
  'custom',
]);

export function getDefaultState(): NotebookState {
  return {
    shell: 'ps7',
    params: { ...DEFAULT_PARAMS },
    customFolders: DEFAULT_QUICK_FOLDERS.filter((f) => f.isCustom).map((f) => ({
      ...f,
    })),
    customCommands: [],
    pinnedIds: [...DEFAULT_PINNED_IDS],
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeParams(raw: unknown): ReleaseParams {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_PARAMS };
  }
  return {
    owner:
      typeof raw.owner === 'string' && raw.owner.trim()
        ? raw.owner
        : DEFAULT_PARAMS.owner,
    repo:
      typeof raw.repo === 'string' && raw.repo.trim()
        ? raw.repo
        : DEFAULT_PARAMS.repo,
    tag:
      typeof raw.tag === 'string' && raw.tag.trim()
        ? raw.tag
        : DEFAULT_PARAMS.tag,
    folder:
      typeof raw.folder === 'string' && raw.folder.trim()
        ? raw.folder
        : DEFAULT_PARAMS.folder,
  };
}

function sanitizeFolders(raw: unknown): QuickFolder[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_QUICK_FOLDERS.filter((f) => f.isCustom).map((f) => ({ ...f }));
  }
  const seen = new Set<string>();
  const result: QuickFolder[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const path = typeof item.path === 'string' ? item.path.trim() : '';
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!path || !label || !id || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, label, path, isCustom: true });
  }
  return result;
}

function sanitizeCustomCommands(raw: unknown): CommandItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CommandItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const ps7 = typeof item.ps7 === 'string' ? item.ps7.trim() : '';
    const cmd = typeof item.cmd === 'string' ? item.cmd.trim() : '';
    if (!id || !title || (!ps7 && !cmd) || seen.has(id)) continue;
    seen.add(id);
    const categoryRaw =
      typeof item.category === 'string' && BUILT_IN_CATEGORIES.has(item.category)
        ? (item.category as CommandItem['category'])
        : 'custom';
    result.push({
      id,
      title,
      description:
        typeof item.description === 'string' ? item.description.trim() : '',
      note:
        typeof item.note === 'string' && item.note.trim()
          ? item.note.trim()
          : undefined,
      category: categoryRaw,
      ps7: ps7 || cmd,
      cmd: cmd || ps7,
      isCustom: true,
    });
  }
  return result;
}

function sanitizeShell(raw: unknown): ShellType {
  return raw === 'cmd' ? 'cmd' : 'ps7';
}

export function sanitizeNotebookState(raw: unknown): NotebookState {
  if (!isPlainObject(raw)) {
    return getDefaultState();
  }
  const pinnedIds = Array.isArray(raw.pinnedIds)
    ? raw.pinnedIds.filter((id): id is string => typeof id === 'string')
    : [...DEFAULT_PINNED_IDS];

  return {
    shell: sanitizeShell(raw.shell),
    params: sanitizeParams(raw.params),
    customFolders: sanitizeFolders(raw.customFolders),
    customCommands: sanitizeCustomCommands(raw.customCommands),
    pinnedIds,
  };
}

export function loadNotebookState(): NotebookState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeNotebookState(parsed);
  } catch {
    return getDefaultState();
  }
}

export function saveNotebookState(state: NotebookState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or privacy-mode storage errors silently.
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy copy path for sandboxed iframes.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCheatsheetTxt(
  commands: CommandItem[],
  shell: ShellType,
  params: ReleaseParams,
): void {
  const shellLabel = shell === 'ps7' ? 'PowerShell 7' : 'Windows CMD';
  const lines: string[] = [
    '========================================',
    'GitRelease CMD — Sổ tay câu lệnh GitHub Releases',
    `Shell: ${shellLabel}`,
    `Repo: ${params.owner}/${params.repo} | Tag: ${params.tag}`,
    `Thư mục: ${params.folder}`,
    '========================================',
    '',
  ];

  commands.forEach((item, index) => {
    lines.push(`${index + 1}. [${CATEGORY_LABELS[item.category]}] ${item.title}`);
    if (item.description) {
      lines.push(`   ${item.description}`);
    }
    lines.push(`   ${renderCommandText(item, shell, params)}`);
    if (item.note) {
      lines.push(`   Lưu ý: ${item.note}`);
    }
    lines.push('');
  });

  const safeRepo = (params.repo || 'video').replace(/[^\w-]/g, '_');
  downloadTextFile(`gitrelease-${safeRepo}-${shell}.txt`, lines.join('\n'));
}

export function buildBackupJson(state: NotebookState): string {
  return JSON.stringify(
    {
      app: 'GitRelease CMD',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...state,
    },
    null,
    2,
  );
}

export function exportBackupJson(state: NotebookState, suffix?: string): void {
  const payload = buildBackupJson(state);
  const dateTag = new Date().toISOString().slice(0, 10);
  const safeSuffix = suffix
    ? `-${suffix.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '')}`
    : '';
  downloadTextFile(`gitrelease-backup-${dateTag}${safeSuffix}.json`, payload);
}

export function loadBackupSnapshots(): BackupSnapshot[] {
  try {
    const raw = window.localStorage.getItem(BACKUPS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: BackupSnapshot[] = [];
    for (const item of parsed) {
      if (!isPlainObject(item)) continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const label =
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim()
          : 'Bản sao lưu';
      const createdAt =
        typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString();
      if (!id || !isPlainObject(item.state)) continue;
      result.push({
        id,
        label,
        createdAt,
        state: sanitizeNotebookState(item.state),
      });
    }
    return result.slice(0, MAX_BACKUPS);
  } catch {
    return [];
  }
}

export function saveBackupSnapshots(snapshots: BackupSnapshot[]): void {
  try {
    window.localStorage.setItem(
      BACKUPS_KEY,
      JSON.stringify(snapshots.slice(0, MAX_BACKUPS)),
    );
  } catch {
    // Ignore quota or privacy-mode storage errors silently.
  }
}

export function createSnapshot(
  state: NotebookState,
  label: string,
): BackupSnapshot {
  const clonedState: NotebookState = {
    shell: state.shell,
    params: { ...state.params },
    customFolders: state.customFolders.map((f) => ({ ...f })),
    customCommands: state.customCommands.map((c) => ({ ...c })),
    pinnedIds: [...state.pinnedIds],
  };
  return {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim() || 'Bản sao lưu thủ công',
    createdAt: new Date().toISOString(),
    state: clonedState,
  };
}

export function prependSnapshot(
  existing: BackupSnapshot[],
  snapshot: BackupSnapshot,
): BackupSnapshot[] {
  return [snapshot, ...existing].slice(0, MAX_BACKUPS);
}
