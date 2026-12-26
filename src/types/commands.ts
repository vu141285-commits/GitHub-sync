export type ShellType = 'ps7' | 'cmd';

export type BuiltInCategory =
  | 'upload'
  | 'remote'
  | 'local'
  | 'video'
  | 'setup';

export type FilterCategory = 'all' | BuiltInCategory | 'custom';

export interface ReleaseParams {
  owner: string;
  repo: string;
  tag: string;
  folder: string;
}

export interface QuickFolder {
  id: string;
  label: string;
  path: string;
  isCustom?: boolean;
}

export interface CommandItem {
  id: string;
  category: BuiltInCategory | 'custom';
  title: string;
  description: string;
  note?: string;
  ps7: string;
  cmd: string;
  isCustom?: boolean;
  defaultPinned?: boolean;
}

export interface NotebookState {
  shell: ShellType;
  params: ReleaseParams;
  customFolders: QuickFolder[];
  customCommands: CommandItem[];
  pinnedIds: string[];
}

export interface BackupSnapshot {
  id: string;
  label: string;
  createdAt: string;
  state: NotebookState;
}

export interface CategoryMeta {
  id: FilterCategory;
  label: string;
}
