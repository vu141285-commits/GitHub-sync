export type CommandCategory =
  | 'all'
  | 'upload'
  | 'remote'
  | 'local'
  | 'media'
  | 'setup'
  | 'custom';

export type ShellType = 'PowerShell 7' | 'PowerShell' | 'CMD' | 'FFmpeg';

export interface WorkspaceConfig {
  repo: string;
  tag: string;
  folder: string;
  threads: number;
  sanitizeNames: boolean;
  skipOver2GB: boolean;
  clobber: boolean;
  deleteAfterUpload: boolean;
  oneLineMode: boolean;
}

export interface CommandItem {
  id: string;
  title: string;
  description: string;
  note?: string;
  category: Exclude<CommandCategory, 'all' | 'custom'>;
  shell: ShellType;
  isCustom?: boolean;
  defaultPinned?: boolean;
  /** Template string used by custom commands or simple static commands */
  template?: string;
  /** Dynamic builder for built-in commands that react to workspace toggles */
  buildCommand?: (config: WorkspaceConfig) => string;
}

export interface SavedState {
  config: WorkspaceConfig;
  savedFolders: string[];
  pinnedIds: string[];
  customCommands: CommandItem[];
}

export interface CategoryMeta {
  id: CommandCategory;
  label: string;
}
