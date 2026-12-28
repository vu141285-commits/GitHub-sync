import type { CategoryMeta, CommandItem, WorkspaceConfig } from '../types';

export const PRESET_FOLDERS: Array<{ label: string; value: string }> = [
  { label: 'Documents', value: '$env:USERPROFILE\\Documents' },
  { label: 'Downloads', value: '$env:USERPROFILE\\Downloads' },
  { label: 'Videos', value: '$env:USERPROFILE\\Videos' },
  { label: 'Desktop', value: '$env:USERPROFILE\\Desktop' },
];

export const DEFAULT_FOLDER =
  'C:\\Users\\Administrator\\Downloads\\UAV-Downloader\\dist\\UAV_Classic\\download';

export const DEFAULT_CONFIG: WorkspaceConfig = {
  repo: 'vu141285-commits/video',
  tag: 'ai',
  folder: DEFAULT_FOLDER,
  threads: 32,
  sanitizeNames: true,
  skipOver2GB: true,
  clobber: true,
  deleteAfterUpload: true,
  oneLineMode: false,
};

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'upload', label: 'Tải lên' },
  { id: 'remote', label: 'Xem & xóa trên Git' },
  { id: 'local', label: 'Xem file trên máy' },
  { id: 'media', label: 'Nén / cắt video' },
  { id: 'setup', label: 'Đăng nhập & cài đặt' },
  { id: 'custom', label: 'Lệnh tôi lưu' },
];

export const CATEGORY_LABELS: Record<Exclude<CommandItem['category'], never>, string> = {
  upload: 'Tải lên',
  remote: 'Xem & xóa trên Git',
  local: 'Xem file trên máy',
  media: 'Nén / cắt video',
  setup: 'Đăng nhập & cài đặt',
};

export const DEFAULT_PINNED_IDS = [
  'upload-parallel-safe',
  'upload-folder-dialog',
  'upload-parallel-keep',
];

function safeFolderExpr(folder: string): string {
  const trimmed = folder.trim() || DEFAULT_FOLDER;
  return `"${trimmed.replace(/"/g, '`"')}"`;
}

function safeRepo(repo: string): string {
  return repo.trim() || 'USER/REPO';
}

function safeTag(tag: string): string {
  return tag.trim() || 'ai';
}

function buildFilter(config: WorkspaceConfig): string {
  return config.skipOver2GB
    ? `{ $_.Name -ne 'desktop.ini' -and $_.Length -lt 2GB }`
    : `{ $_.Name -ne 'desktop.ini' }`;
}

function buildSanitizeBlock(dirVar: string, oneLine: boolean): string {
  const lines = [
    `Get-ChildItem -LiteralPath ${dirVar} -File | Where-Object { $_.Name -ne 'desktop.ini' } | ForEach-Object {`,
    `  $ext = $_.Extension`,
    `  $base = [IO.Path]::GetFileNameWithoutExtension($_.Name).Normalize([Text.NormalizationForm]::FormD)`,
    `  $base = ([regex]::Replace($base, '\\p{Mn}', '')).Replace('đ','d').Replace('Đ','D')`,
    `  $base = ([regex]::Replace($base, '[^a-zA-Z0-9._-]+', '-')).Trim('.-_')`,
    `  if (-not $base) { $base = 'file' }`,
    `  if ($base.Length -gt 120) { $base = $base.Substring(0,120).Trim('.-_') }`,
    `  $newName = "$base$ext"`,
    `  if ($newName -ne $_.Name) {`,
    `    $i = 1`,
    `    while (Test-Path -LiteralPath (Join-Path ${dirVar} $newName)) { $newName = "$base-$i$ext"; $i++ }`,
    `    Rename-Item -LiteralPath $_.FullName -NewName $newName`,
    `  }`,
    `}`,
  ];
  return oneLine ? lines.map((l) => l.trim()).join(' ; ').replace(/\{ ; /g, '{ ').replace(/ ; \}/g, ' }') : lines.join('\n');
}

function buildParallelUpload(
  config: WorkspaceConfig,
  overrides?: {
    deleteAfter?: boolean;
    sanitize?: boolean;
    threads?: number;
    useDialog?: boolean;
  }
): string {
  const deleteAfter = overrides?.deleteAfter ?? config.deleteAfterUpload;
  const sanitize = overrides?.sanitize ?? config.sanitizeNames;
  const threads = overrides?.threads ?? config.threads;
  const useDialog = overrides?.useDialog ?? false;
  const clobberFlag = config.clobber ? ' --clobber' : '';
  const filter = buildFilter(config);
  const repo = safeRepo(config.repo);
  const tag = safeTag(config.tag);

  const okAction = deleteAfter
    ? `Remove-Item -LiteralPath $_.FullName -Force ; Write-Host "OK & da xoa: $($_.Name)" -ForegroundColor Green`
    : `Write-Host "OK: $($_.Name)" -ForegroundColor Green`;

  const uploadBody =
    threads > 1
      ? [
          `Get-ChildItem -LiteralPath $dir -File | Where-Object ${filter} | ForEach-Object -Parallel {`,
          `  Write-Host "Uploading $($_.Name)..."`,
          `  $LASTEXITCODE = 1`,
          `  gh release upload $using:tag $_.FullName -R $using:repo${clobberFlag}`,
          `  if ($LASTEXITCODE -eq 0) { ${okAction} } else { Write-Host "LOI, giu lai: $($_.Name)" -ForegroundColor Red }`,
          `} -ThrottleLimit ${threads}`,
        ]
      : [
          `Get-ChildItem -LiteralPath $dir -File | Where-Object ${filter} | ForEach-Object {`,
          `  Write-Host "Uploading $($_.Name)..."`,
          `  $LASTEXITCODE = 1`,
          `  gh release upload $tag $_.FullName -R $repo${clobberFlag}`,
          `  if ($LASTEXITCODE -eq 0) { ${okAction} } else { Write-Host "LOI, giu lai: $($_.Name)" -ForegroundColor Red }`,
          `}`,
        ];

  const joinOneLine = (lines: string[]) =>
    lines
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ; ')
      .replace(/\{ ; /g, '{ ')
      .replace(/ ; \}/g, ' }');

  if (useDialog) {
    const dialogHeader = [
      `Add-Type -AssemblyName System.Windows.Forms`,
      `$dlg = New-Object System.Windows.Forms.FolderBrowserDialog`,
      `$dlg.Description = "Chọn thư mục chứa file cần upload"`,
      `if ($dlg.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { Write-Host "Đã hủy chọn thư mục."; return }`,
      `$dir = $dlg.SelectedPath`,
      `$repo = "${repo}"`,
      `$tag = "${tag}"`,
    ];
    const parts = [
      ...dialogHeader,
      ...(sanitize ? [buildSanitizeBlock('$dir', config.oneLineMode)] : []),
      ...uploadBody,
    ];
    if (config.oneLineMode) {
      return joinOneLine(parts);
    }
    const readable = [
      ...dialogHeader,
      '',
      ...(sanitize ? ['# Đổi tên an toàn (bỏ dấu, [ ], #, emoji, khoảng trắng)', buildSanitizeBlock('$dir', false), ''] : []),
      `# Upload ${threads > 1 ? `${threads} luồng song song` : 'tuần tự'}`,
      uploadBody.join('\n'),
    ];
    return readable.join('\n');
  }

  const dirExpr = safeFolderExpr(config.folder);
  if (config.oneLineMode) {
    const header = `$dir = ${dirExpr} ; $repo = "${repo}" ; $tag = "${tag}"`;
    const sanitizePart = sanitize ? ` ; ${buildSanitizeBlock('$dir', true)}` : '';
    const uploadPart = joinOneLine(uploadBody);
    return `${header}${sanitizePart} ; ${uploadPart}`;
  }

  const blocks = [
    `$dir = ${dirExpr}\n$repo = "${repo}"\n$tag = "${tag}"`,
    ...(sanitize ? [`# Bước 1: Đổi tên an toàn (bỏ dấu tiếng Việt, [ ], #, emoji, khoảng trắng)\n${buildSanitizeBlock('$dir', false)}`] : []),
    `# ${sanitize ? 'Bước 2: ' : ''}Upload ${threads > 1 ? `song song ${threads} luồng` : 'tuần tự'}${config.clobber ? ', ghi đè' : ''}${deleteAfter ? ' & xóa file gốc khi thành công' : ''}\n${uploadBody.join('\n')}`,
  ];
  return blocks.join('\n\n');
}

export function resolveCommandText(item: CommandItem, config: WorkspaceConfig): string {
  if (item.buildCommand) {
    return item.buildCommand(config);
  }
  const raw = item.template ?? '';
  return raw
    .replaceAll('{{FOLDER}}', config.folder.trim() || '$env:USERPROFILE\\Documents')
    .replaceAll('{{REPO}}', safeRepo(config.repo))
    .replaceAll('{{TAG}}', safeTag(config.tag))
    .replaceAll('{{THREADS}}', String(config.threads));
}

export const BUILTIN_COMMANDS: CommandItem[] = [
  // ======================== TẢI LÊN ========================
  {
    id: 'upload-parallel-safe',
    title: 'Upload song song nhiều luồng (tùy chỉnh đổi tên, ghi đè & xóa)',
    description:
      'Tự áp dụng cấu hình bên trên: chạy song song theo số luồng bạn chọn, tự đổi tên bỏ [ ] # emoji, lọc file < 2GB và chỉ xóa file gốc khi upload thành công.',
    note: 'Chạy trên PowerShell 7 (pwsh). Nếu dùng 32 luồng bị GitHub báo lỗi giới hạn tốc độ (429/403), hãy hạ xuống 6 hoặc 8 luồng.',
    category: 'upload',
    shell: 'PowerShell 7',
    defaultPinned: true,
    buildCommand: (config) => buildParallelUpload(config),
  },
  {
    id: 'upload-folder-dialog',
    title: 'Tự mở hộp thoại chọn thư mục bất kỳ trên PC rồi up song song',
    description:
      'Bật cửa sổ Windows chọn ổ C:, D:, E:, G: tùy ý (khỏi gõ đường dẫn), tự đổi tên an toàn, upload theo số luồng và xóa file khi up xong.',
    note: 'Cửa sổ chọn thư mục đôi khi mở phía sau Terminal, hãy kiểm tra thanh Taskbar.',
    category: 'upload',
    shell: 'PowerShell 7',
    defaultPinned: true,
    buildCommand: (config) => buildParallelUpload(config, { useDialog: true }),
  },
  {
    id: 'upload-parallel-keep',
    title: 'Upload song song nhiều luồng (GIỮ nguyên file gốc trên máy)',
    description:
      'Đẩy nhiều file cùng lúc lên Release để tăng tốc tối đa nhưng tuyệt đối không xóa file trên ổ cứng.',
    note: 'Nên dùng khi backup lần đầu hoặc muốn kiểm tra lại trên GitHub trước khi xóa tay.',
    category: 'upload',
    shell: 'PowerShell 7',
    defaultPinned: true,
    buildCommand: (config) => buildParallelUpload(config, { deleteAfter: false }),
  },
  {
    id: 'upload-sanitize-only',
    title: 'Chỉ đổi tên an toàn cho toàn bộ file (chưa upload)',
    description:
      'Bỏ dấu tiếng Việt, chuyển khoảng trắng thành gạch ngang, xóa ký tự [ ], #, emoji và chống trùng tên — giúp tránh triệt để 3 lỗi thường gặp của gh.',
    note: 'Chạy lệnh này xong bạn có thể kiểm tra lại tên file rồi mới bấm upload.',
    category: 'upload',
    shell: 'PowerShell 7',
    buildCommand: (config) => {
      const dirExpr = safeFolderExpr(config.folder);
      if (config.oneLineMode) {
        return `$dir = ${dirExpr} ; ${buildSanitizeBlock('$dir', true)} ; Write-Host "Đã chuẩn hóa tên toàn bộ file." -ForegroundColor Green`;
      }
      return `$dir = ${dirExpr}\n${buildSanitizeBlock('$dir', false)}\nWrite-Host "Đã chuẩn hóa tên toàn bộ file." -ForegroundColor Green`;
    },
  },
  {
    id: 'upload-skip-existing',
    title: 'Upload song song & tự BỎ QUA file đã có sẵn trên Release',
    description:
      'Tải danh sách tên file trên Release trước, sau đó chỉ đẩy những file chưa có — tránh lỗi HTTP 422 và tránh up trùng khi tiếp tục dở dang.',
    note: 'Rất hữu ích khi lần trước bị rớt mạng hoặc đã đổi tên file xong nhưng sợ trùng bản cũ.',
    category: 'upload',
    shell: 'PowerShell 7',
    buildCommand: (config) => {
      const dirExpr = safeFolderExpr(config.folder);
      const repo = safeRepo(config.repo);
      const tag = safeTag(config.tag);
      const filter = buildFilter(config);
      const delPart = config.deleteAfterUpload ? ' ; Remove-Item -LiteralPath $_.FullName -Force' : '';
      const clobberFlag = config.clobber ? ' --clobber' : '';
      const lines = [
        `$dir = ${dirExpr}`,
        `$repo = "${repo}"`,
        `$tag = "${tag}"`,
        `$existing = (gh release view $tag -R $repo --json assets | ConvertFrom-Json).assets.name`,
        `Get-ChildItem -LiteralPath $dir -File | Where-Object ${filter} | Where-Object { $existing -notcontains $_.Name } | ForEach-Object -Parallel {`,
        `  Write-Host "Uploading $($_.Name)..."`,
        `  gh release upload $using:tag $_.FullName -R $using:repo${clobberFlag}`,
        `  if ($LASTEXITCODE -eq 0) { Write-Host "OK: $($_.Name)" -ForegroundColor Green${delPart} } else { Write-Host "LỖI: $($_.Name)" -ForegroundColor Red }`,
        `} -ThrottleLimit ${config.threads}`,
      ];
      return config.oneLineMode ? lines.join(' ; ').replace(/\{ ; /g, '{ ').replace(/ ; \}/g, ' }') : lines.join('\n');
    },
  },
  {
    id: 'upload-single-call',
    title: 'Upload nhiều file trong 1 lệnh gh duy nhất (không cần -Parallel)',
    description:
      'Gom danh sách đường dẫn file truyền thẳng vào một lệnh gh release upload để bỏ qua chi phí khởi động lại gh.exe nhiều lần.',
    note: 'Hợp khi up ít file vừa/nhỏ hoặc chạy trên PowerShell 5.1 cũ.',
    category: 'upload',
    shell: 'PowerShell',
    buildCommand: (config) => {
      const dirExpr = safeFolderExpr(config.folder);
      const filter = buildFilter(config);
      const clobberFlag = config.clobber ? ' --clobber' : '';
      return `$files = (Get-ChildItem -LiteralPath ${dirExpr} -File | Where-Object ${filter}).FullName\nif ($files) { gh release upload ${safeTag(config.tag)} $files -R ${safeRepo(config.repo)}${clobberFlag} } else { Write-Host "Không có file hợp lệ." }`;
    },
  },
  {
    id: 'upload-one-file',
    title: 'Upload 1 file duy nhất bất kỳ',
    description:
      'Dùng nhanh khi chỉ muốn đẩy lẻ một file cụ thể lên Release.',
    note: 'Thay đường dẫn mẫu bằng file thật (nên đổi tên bỏ [ ] và # trước).',
    category: 'upload',
    shell: 'CMD',
    buildCommand: (config) =>
      `gh release upload ${safeTag(config.tag)} "D:\\Videos\\ten-file.mp4" -R ${safeRepo(config.repo)}${config.clobber ? ' --clobber' : ''}`,
  },

  // ======================== XEM & XÓA TRÊN GIT ========================
  {
    id: 'remote-list-assets',
    title: 'Liệt kê toàn bộ file đang có trên Release (kèm dung lượng MB)',
    description:
      'Hiển thị tên file, dung lượng MB và lượt tải của tất cả assets hiện có trên GitHub Release.',
    category: 'remote',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `(gh release view ${safeTag(config.tag)} -R ${safeRepo(config.repo)} --json assets | ConvertFrom-Json).assets | Select-Object name, @{Name='MB';Expression={[math]::Round($_.size/1MB,1)}}, downloadCount | Format-Table -AutoSize`,
  },
  {
    id: 'remote-list-problem-names',
    title: 'Tìm file trên Release có tên cũ chứa dấu cách, tiếng Việt hoặc [ ] #',
    description:
      'Rà nhanh những file dễ gây lỗi HTTP 422 hoặc không khớp khi chạy --clobber.',
    category: 'remote',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `(gh release view ${safeTag(config.tag)} -R ${safeRepo(config.repo)} --json assets | ConvertFrom-Json).assets | Where-Object { $_.name -match '[^a-zA-Z0-9._-]' } | Select-Object name, @{Name='MB';Expression={[math]::Round($_.size/1MB,1)}} | Format-Table -AutoSize`,
  },
  {
    id: 'remote-delete-one',
    title: 'Xóa 1 file cụ thể trên Release theo tên',
    description:
      'Xóa nhanh một asset bị lỗi hoặc muốn up lại từ đầu.',
    note: 'Sao chép chính xác cột name từ lệnh liệt kê phía trên.',
    category: 'remote',
    shell: 'CMD',
    buildCommand: (config) =>
      `gh release delete-asset ${safeTag(config.tag)} "ten-file.mp4" -R ${safeRepo(config.repo)} --yes`,
  },
  {
    id: 'remote-delete-nonascii',
    title: 'Xóa hàng loạt file tên cũ có dấu cách / tiếng Việt trên Release (có hỏi xác nhận)',
    description:
      'Liệt kê trước danh sách file có ký tự đặc biệt rồi hỏi y/n trước khi xóa khỏi GitHub.',
    note: 'Dùng khi bạn muốn dọn bản cũ có dấu để tránh trùng sau khi đổi tên ASCII.',
    category: 'remote',
    shell: 'PowerShell 7',
    buildCommand: (config) => {
      const repo = safeRepo(config.repo);
      const tag = safeTag(config.tag);
      return [
        `$repo = "${repo}" ; $tag = "${tag}"`,
        `$bad = (gh release view $tag -R $repo --json assets | ConvertFrom-Json).assets | Where-Object { $_.name -match '[^a-zA-Z0-9._-]' }`,
        `$bad | Select-Object -ExpandProperty name`,
        `$ans = Read-Host "Xóa $($bad.Count) file ở trên khỏi Release $tag? (y/n)"`,
        `if ($ans -eq 'y') { $bad | ForEach-Object { gh release delete-asset $tag $_.name -R $repo --yes } }`,
      ].join('\n');
    },
  },
  {
    id: 'remote-create-release',
    title: 'Tạo Release mới (tag mới) trên repo',
    description:
      'Tạo sẵn bản phát hành mới nếu tag chưa tồn tại trước khi upload.',
    category: 'remote',
    shell: 'CMD',
    buildCommand: (config) =>
      `gh release create ${safeTag(config.tag)} -R ${safeRepo(config.repo)} --title "Release ${safeTag(config.tag)}" --notes "Lưu trữ file video"`,
  },
  {
    id: 'remote-open-web',
    title: 'Mở trang Release trực tiếp trên trình duyệt',
    description:
      'Nhảy thẳng tới danh sách file đã upload trên GitHub để kiểm tra bằng mắt.',
    category: 'remote',
    shell: 'CMD',
    buildCommand: (config) =>
      `gh release view ${safeTag(config.tag)} -R ${safeRepo(config.repo)} --web`,
  },

  // ======================== XEM FILE TRÊN MÁY ========================
  {
    id: 'local-list-sizes',
    title: 'Liệt kê file trong thư mục (sắp xếp nặng đến nhẹ)',
    description:
      'Xem nhanh dung lượng từng file theo MB/GB để biết file nào up lâu hoặc vượt giới hạn.',
    category: 'local',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `Get-ChildItem -LiteralPath ${safeFolderExpr(config.folder)} -File | Where-Object { $_.Name -ne 'desktop.ini' } | Sort-Object Length -Descending | Select-Object Name, @{Name='MB';Expression={[math]::Round($_.Length/1MB,1)}}, @{Name='GB';Expression={[math]::Round($_.Length/1GB,2)}} | Format-Table -AutoSize`,
  },
  {
    id: 'local-find-over-2gb',
    title: 'Lọc riêng file ≥ 2GB (GitHub Releases không nhận)',
    description:
      'Tìm những video nặng từ 2GB trở lên để cắt nhỏ bằng ffmpeg hoặc nén lại trước khi up.',
    category: 'local',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `Get-ChildItem -LiteralPath ${safeFolderExpr(config.folder)} -File | Where-Object { $_.Length -ge 2GB } | Select-Object Name, @{Name='GB';Expression={[math]::Round($_.Length/1GB,2)}} | Format-Table -AutoSize`,
  },
  {
    id: 'local-scan-bad-chars',
    title: 'Kiểm tra file có ký tự gây lỗi ([ ], #, tiếng Việt, emoji)',
    description:
      'Quét trước thư mục xem những file nào cần đổi tên để tránh lỗi no matches found / HTTP 422.',
    category: 'local',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `Get-ChildItem -LiteralPath ${safeFolderExpr(config.folder)} -File | Where-Object { $_.Name -ne 'desktop.ini' -and $_.Name -match '[^a-zA-Z0-9._-]' } | Select-Object Name | Format-Table -AutoSize`,
  },
  {
    id: 'local-summary',
    title: 'Đếm tổng số file & tổng dung lượng thư mục',
    description:
      'Xem nhanh còn bao nhiêu file và bao nhiêu GB chưa upload.',
    category: 'local',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `$files = Get-ChildItem -LiteralPath ${safeFolderExpr(config.folder)} -File | Where-Object { $_.Name -ne 'desktop.ini' }; $gb = [math]::Round(($files | Measure-Object Length -Sum).Sum / 1GB, 2); Write-Host "Tổng: $($files.Count) file · $gb GB"`,
  },

  // ======================== NÉN / CẮT VIDEO ========================
  {
    id: 'media-zip-folder',
    title: 'Nén nhiều file nhỏ thành 1 file .zip để up nhanh hơn',
    description:
      'Khi thư mục có hàng trăm file nhỏ, nén lại thành 1 file .zip rồi up 1 lần sẽ nhanh hơn nhiều.',
    note: 'Lệnh tar có sẵn trên Windows 10/11, nén nhanh hơn Compress-Archive.',
    category: 'media',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `tar -a -c -f "$env:USERPROFILE\\Desktop\\upload-batch.zip" -C ${safeFolderExpr(config.folder)} .`,
  },
  {
    id: 'media-split-video',
    title: 'Cắt video ≥ 2GB thành từng phần ~1.8GB (không giảm chất lượng)',
    description:
      'Dùng ffmpeg cắt nhanh theo copy stream (-c copy) để mỗi phần đều dưới giới hạn 2GB của GitHub.',
    note: 'Đổi ten-video.mp4 thành tên video thật của bạn. Có thể chia đều bằng -segment_time 00:25:00.',
    category: 'media',
    shell: 'FFmpeg',
    template: `ffmpeg -i "ten-video.mp4" -c copy -map 0 -segment_time 00:25:00 -f segment -reset_timestamps 1 "part_%02d.mp4"`,
  },
  {
    id: 'media-ts-to-mp4',
    title: 'Đổi hàng loạt file .ts sang .mp4 siêu nhanh (không render lại)',
    description:
      'Đóng gói lại luồng video .ts sang .mp4 bằng -c copy, giữ nguyên 100% chất lượng gốc.',
    note: 'Cần cài ffmpeg trước (winget install Gyan.FFmpeg).',
    category: 'media',
    shell: 'PowerShell 7',
    buildCommand: (config) =>
      `Get-ChildItem -LiteralPath ${safeFolderExpr(config.folder)} -Filter *.ts | ForEach-Object { $out = [IO.Path]::ChangeExtension($_.FullName, '.mp4'); ffmpeg -i $_.FullName -c copy $out }`,
  },

  // ======================== ĐĂNG NHẬP & CÀI ĐẶT ========================
  {
    id: 'setup-install-tools',
    title: 'Cài PowerShell 7 & GitHub CLI (gh) bằng winget',
    description:
      'Cài nhanh hai công cụ bắt buộc để dùng lệnh upload song song -Parallel.',
    note: 'Sau khi cài xong, đóng terminal cũ và mở lại cửa sổ PowerShell 7 mới.',
    category: 'setup',
    shell: 'CMD',
    template: `winget install --id Microsoft.PowerShell -e && winget install --id GitHub.cli -e`,
  },
  {
    id: 'setup-gh-login',
    title: 'Đăng nhập tài khoản GitHub trên CLI',
    description:
      'Xác thực một lần qua trình duyệt để chạy mọi lệnh gh release không cần nhập mật khẩu.',
    category: 'setup',
    shell: 'CMD',
    template: `gh auth login`,
  },
  {
    id: 'setup-check-env',
    title: 'Kiểm tra phiên bản PowerShell 7 & trạng thái đăng nhập gh',
    description:
      'Đảm bảo đang mở đúng PowerShell 7 (có hỗ trợ -Parallel) và gh đã login đúng tài khoản.',
    category: 'setup',
    shell: 'PowerShell 7',
    template: `$PSVersionTable.PSVersion ; gh --version ; gh auth status`,
  },
  {
    id: 'setup-install-ffmpeg',
    title: 'Cài ffmpeg (để cắt video ≥ 2GB hoặc đổi .ts sang .mp4)',
    description:
      'Cài ffmpeg chính chủ thông qua Windows Package Manager (winget).',
    category: 'setup',
    shell: 'CMD',
    template: `winget install --id Gyan.FFmpeg -e`,
  },
];
