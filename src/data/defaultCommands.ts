import type {
  BuiltInCategory,
  CategoryMeta,
  CommandItem,
  QuickFolder,
  ReleaseParams,
  ShellType,
} from '../types/commands';

export const DEFAULT_PARAMS: ReleaseParams = {
  owner: 'vu141285-commits',
  repo: 'video',
  tag: '1.0',
  folder: '%USERPROFILE%\\Documents',
};

export const DEFAULT_QUICK_FOLDERS: QuickFolder[] = [
  {
    id: 'documents',
    label: 'Documents',
    path: '%USERPROFILE%\\Documents',
  },
  {
    id: 'downloads',
    label: 'Downloads',
    path: '%USERPROFILE%\\Downloads',
  },
  {
    id: 'videos',
    label: 'Videos',
    path: '%USERPROFILE%\\Videos',
  },
  {
    id: 'desktop',
    label: 'Desktop',
    path: '%USERPROFILE%\\Desktop',
  },
  {
    id: 'd-videos',
    label: 'D:\\Videos',
    path: 'D:\\Videos',
    isCustom: true,
  },
];

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'upload', label: 'Tải lên' },
  { id: 'remote', label: 'Xem & xóa trên Git' },
  { id: 'local', label: 'Xem file trên máy' },
  { id: 'video', label: 'Nén / cắt video' },
  { id: 'setup', label: 'Đăng nhập & cài đặt' },
  { id: 'custom', label: 'Lệnh tôi lưu' },
];

export const CATEGORY_LABELS: Record<BuiltInCategory | 'custom', string> = {
  upload: 'Tải lên',
  remote: 'Xem & xóa trên Git',
  local: 'Xem file trên máy',
  video: 'Nén / cắt video',
  setup: 'Đăng nhập & cài đặt',
  custom: 'Lệnh tôi lưu',
};

export const DEFAULT_COMMANDS: CommandItem[] = [
  // Tải lên (8)
  {
    id: 'upload-rename-parallel-6',
    category: 'upload',
    title: 'Đổi tên an toàn & upload song song 6 luồng (ghi đè + xóa)',
    description:
      'Tự bỏ dấu tiếng Việt, khoảng trắng, ký tự đặc biệt, bỏ qua file 0 byte / >= 2GB / desktop.ini / Thumbs.db, upload song song đúng 6 luồng (tự thử lại 3 lần nếu lỗi mạng) và chỉ xóa file gốc khi upload thành công.',
    note: 'Nút "Chép lệnh up + ghi đè + xóa" trên thanh trên cùng sẽ chép nhanh chính script này. Tự chạy song song 6 luồng trên PowerShell 7+ (tự chuyển tuần tự trên PowerShell 5.1).',
    ps7: `& {
  $dir = "{PS_FOLDER}"
  $repo = "{OWNER}/{REPO}"
  $tag = "{TAG}"
  $maxParallel = 6
  $maxBytes = 2GB
  $skipNames = @('desktop.ini', 'thumbs.db')

  if (-not (Test-Path -LiteralPath $dir -PathType Container)) {
    Write-Host "Không tìm thấy thư mục: $dir" -ForegroundColor Red
    return
  }

  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "Chưa tìm thấy lệnh 'gh'. Hãy cài GitHub CLI rồi mở lại Terminal." -ForegroundColor Red
    return
  }

  # Bước 1: Đổi tên an toàn (gom mảng trước khi đổi tên để tránh duyệt lặp file)
  $filesToRename = @(Get-ChildItem -LiteralPath $dir -File | Where-Object { $skipNames -notcontains $_.Name.ToLowerInvariant() })
  foreach ($item in $filesToRename) {
    $ext = ([regex]::Replace($item.Extension, '[^a-zA-Z0-9.]', '')).ToLowerInvariant()
    $base = [IO.Path]::GetFileNameWithoutExtension($item.Name).Normalize([Text.NormalizationForm]::FormD)
    $base = ([regex]::Replace($base, '\\p{Mn}', '')).Replace('đ','d').Replace('Đ','D')
    $base = ([regex]::Replace($base, '[^a-zA-Z0-9._-]+', '-')).Trim('.-_')
    if ($base.Length -gt 120) { $base = $base.Substring(0,120).Trim('.-_') }
    if (-not $base) { $base = 'file' }
    $newName = "$base$ext"
    if ($newName -cne $item.Name) {
      $candidate = $newName
      if ($newName.ToLowerInvariant() -ne $item.Name.ToLowerInvariant()) {
        $i = 1
        while (Test-Path -LiteralPath (Join-Path $dir $candidate)) { $candidate = "$base-$i$ext"; $i++ }
      }
      try {
        Rename-Item -LiteralPath $item.FullName -NewName $candidate -ErrorAction Stop
        Write-Host "Đã đổi tên: $($item.Name) -> $candidate" -ForegroundColor DarkGray
      } catch {
        Write-Host "Không đổi tên được (file đang mở?): $($item.Name)" -ForegroundColor Yellow
      }
    }
  }

  # Bước 2: Báo trước file 0 byte hoặc >= 2GB
  $allFiles = @(Get-ChildItem -LiteralPath $dir -File | Where-Object { $skipNames -notcontains $_.Name.ToLowerInvariant() })
  foreach ($f in ($allFiles | Where-Object { $_.Length -eq 0 -or $_.Length -ge $maxBytes })) {
    Write-Host "BỎ QUA (0 byte hoặc >= 2GB): $($f.Name)" -ForegroundColor Yellow
  }

  $uploadList = @($allFiles | Where-Object { $_.Length -gt 0 -and $_.Length -lt $maxBytes })
  if ($uploadList.Count -eq 0) {
    Write-Host "Không có file hợp lệ để upload trong: $dir" -ForegroundColor Yellow
    return
  }

  $worker = @'
param($file, $repo, $tag)
$ok = $false
for ($try = 1; $try -le 3; $try++) {
  Write-Host "Uploading ($try/3): $($file.Name)..."
  $code = 1
  try {
    $LASTEXITCODE = 1
    gh release upload $tag $file.FullName -R $repo --clobber
    $code = $LASTEXITCODE
  } catch {
    Write-Host "Lỗi gọi gh ($($file.Name)): $($_.Exception.Message)" -ForegroundColor Red
    $code = 1
  }
  if ($code -eq 0) { $ok = $true; break }
  if ($try -lt 3) { Start-Sleep -Seconds (2 * $try) }
}
if ($ok) {
  try {
    Remove-Item -LiteralPath $file.FullName -Force -ErrorAction Stop
    Write-Host "OK & đã xóa: $($file.Name)" -ForegroundColor Green
  } catch {
    Write-Host "Upload OK nhưng không xóa được: $($file.Name)" -ForegroundColor Yellow
  }
} else {
  Write-Host "LỖI sau 3 lần thử, giữ lại file: $($file.Name)" -ForegroundColor Red
}
'@

  # Bước 3: PowerShell 7+ upload song song 6 luồng; PowerShell 5.1 tự chạy tuần tự
  if ($PSVersionTable.PSVersion.Major -ge 7) {
    $uploadList | ForEach-Object -Parallel {
      $fn = [scriptblock]::Create($using:worker)
      & $fn $_ $using:repo $using:tag
    } -ThrottleLimit $maxParallel
  } else {
    Write-Host "Đang chạy PowerShell $($PSVersionTable.PSVersion) — tự chuyển sang upload tuần tự." -ForegroundColor Yellow
    $fn = [scriptblock]::Create($worker)
    foreach ($f in $uploadList) {
      & $fn $f $repo $tag
    }
  }
}`,
    cmd: 'for %F in ("{CMD_FOLDER}\\*") do @if /I not "%~nxF"=="desktop.ini" if /I not "%~nxF"=="thumbs.db" (if %~zF GTR 0 if %~zF LSS 2147483648 (echo Uploading "%~nxF"... & gh release upload {TAG} "%~fF" -R {OWNER}/{REPO} --clobber && del /F /Q "%~fF") else (echo BO QUA: "%~nxF"))',
    defaultPinned: true,
  },
  {
    id: 'upload-all-files',
    category: 'upload',
    title: 'Upload TẤT CẢ các file trong thư mục (mọi định dạng)',
    description:
      'Tự động bỏ qua file ẩn hệ thống (desktop.ini) và upload mọi file thường có trong thư mục.',
    note: 'Muốn bỏ qua file >= 2 GB để không lỗi, thêm: | Where-Object { $_.Length -lt 2GB } trước ForEach-Object.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { Write-Host "Uploading $($_.Name)..." ; gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber }',
    cmd: 'for %F in ("{CMD_FOLDER}\\*") do @if /I not "%~nxF"=="desktop.ini" (echo Uploading "%~nxF"... & gh release upload {TAG} "%~fF" -R {OWNER}/{REPO} --clobber)',
    defaultPinned: true,
  },
  {
    id: 'upload-folder-picker-delete',
    category: 'upload',
    title: 'Tự mở hộp thoại chọn thư mục bất kỳ trên PC rồi up + ghi đè + xóa',
    description:
      'Bật cửa sổ Windows chọn ổ C:, D:, E:, G: tùy ý (khỏi gõ đường dẫn), tự đổi tên bỏ khoảng trắng nếu cần, upload ghi đè (--clobber) và chỉ xóa file khi up thành công.',
    note: 'Chỉ chạy trên PowerShell 7 (Windows). Cửa sổ chọn thư mục đôi khi mở phía sau cửa sổ Terminal, hãy kiểm tra thanh Taskbar.',
    ps7: 'Add-Type -AssemblyName System.Windows.Forms; $dlg = New-Object System.Windows.Forms.FolderBrowserDialog; $dlg.Description = "Chọn thư mục cần upload lên GitHub Release {TAG}"; if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Get-ChildItem -Path $dlg.SelectedPath -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { $safe = ($_.BaseName -replace \'[^\\w\\-]\', \'_\').Trim(\'_\') + $_.Extension.ToLower(); $target = Join-Path $_.DirectoryName $safe; if ($_.Name -ne $safe -and -not (Test-Path $target)) { Rename-Item -LiteralPath $_.FullName -NewName $safe; $file = Get-Item -LiteralPath $target } else { $file = $_ }; Write-Host "Đang up $($file.Name)..." -ForegroundColor Cyan; gh release upload {TAG} $file.FullName -R {OWNER}/{REPO} --clobber; if ($LASTEXITCODE -eq 0) { Remove-Item -LiteralPath $file.FullName -Force; Write-Host "Đã up & xóa $($file.Name)" -ForegroundColor Green } else { Write-Host "Lỗi khi up $($file.Name), giữ nguyên file." -ForegroundColor Red } } }',
    cmd: 'pwsh -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; if ($d.ShowDialog() -eq \'OK\') { Get-ChildItem -Path $d.SelectedPath -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber; if ($LASTEXITCODE -eq 0) { Remove-Item -LiteralPath $_.FullName -Force } } }"',
    defaultPinned: true,
  },
  {
    id: 'upload-clobber-delete',
    category: 'upload',
    title: 'Upload, ghi đè (--clobber) và TỰ XÓA file gốc sau khi up xong',
    description:
      'Giải phóng ổ cứng ngay lập tức: upload toàn bộ file trong thư mục đã chọn, ghi đè nếu trùng tên và chỉ xóa file trên PC khi gh trả về thành công.',
    note: 'Bản đơn giản chạy tuần tự (không đổi tên tự động). Dùng lệnh "Đổi tên an toàn & upload song song 6 luồng" nếu muốn tự bỏ dấu tiếng Việt và chạy nhanh hơn.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { Write-Host "Uploading $($_.Name)..." ; gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber ; if ($LASTEXITCODE -eq 0) { Remove-Item -LiteralPath $_.FullName -Force ; Write-Host "OK & đã xóa: $($_.Name)" -ForegroundColor Green } else { Write-Host "LỖI, giữ lại file: $($_.Name)" -ForegroundColor Red } }',
    cmd: 'for %F in ("{CMD_FOLDER}\\*") do @if /I not "%~nxF"=="desktop.ini" (echo Uploading "%~nxF"... & gh release upload {TAG} "%~fF" -R {OWNER}/{REPO} --clobber && del /F /Q "%~fF")',
  },
  {
    id: 'upload-videos-only',
    category: 'upload',
    title: 'Chỉ upload file video (.mp4, .mov, .mkv) và ghi đè',
    description:
      'Bỏ qua ảnh, tài liệu hay file tạm — chỉ upload các định dạng video phổ biến trong thư mục.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File -Include *.mp4,*.mov,*.mkv,*.webm -Recurse:$false | ForEach-Object { Write-Host "Uploading $($_.Name)..." ; gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber }',
    cmd: 'for %F in ("{CMD_FOLDER}\\*.mp4" "{CMD_FOLDER}\\*.mov" "{CMD_FOLDER}\\*.mkv") do @if exist "%~fF" (echo Uploading "%~nxF"... & gh release upload {TAG} "%~fF" -R {OWNER}/{REPO} --clobber)',
  },
  {
    id: 'upload-under-2gb',
    category: 'upload',
    title: 'Upload an toàn (tự bỏ qua file >= 2 GB)',
    description:
      'GitHub Releases giới hạn mỗi file < 2 GB. Lệnh này tự lọc file nhỏ hơn 2 GB để không bị ngắt giữa chừng.',
    note: 'Các file lớn hơn hoặc bằng 2 GB sẽ được in tên ra màn hình để bạn nén hoặc cắt bằng nhóm Nén / cắt video.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { if ($_.Length -lt 2GB) { Write-Host "Uploading $($_.Name)..." ; gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber } else { Write-Host "BỎ QUA (>=2GB): $($_.Name)" -ForegroundColor Yellow } }',
    cmd: 'for %F in ("{CMD_FOLDER}\\*") do @if /I not "%~nxF"=="desktop.ini" (if %~zF LSS 2147483648 (echo Uploading "%~nxF"... & gh release upload {TAG} "%~fF" -R {OWNER}/{REPO} --clobber) else (echo BO QUA ^>=2GB: "%~nxF"))',
  },
  {
    id: 'upload-single-file',
    category: 'upload',
    title: 'Upload 1 file cụ thể có dấu cách trong tên',
    description:
      'Thay tên file ten_video.mp4 trước khi chạy để up lẻ 1 file và ghi đè nếu đã tồn tại trên Release.',
    ps7: 'gh release upload {TAG} "{PS_FOLDER}\\ten_video.mp4" -R {OWNER}/{REPO} --clobber',
    cmd: 'gh release upload {TAG} "{CMD_FOLDER}\\ten_video.mp4" -R {OWNER}/{REPO} --clobber',
  },
  {
    id: 'upload-latest-n',
    category: 'upload',
    title: 'Upload 5 file mới nhất trong thư mục',
    description:
      'Hữu ích khi bạn vừa xuất thêm vài video mới và không muốn quét lại hàng chục file cũ.',
    note: 'Đổi số 5 thành số lượng file bạn muốn upload.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' } | Sort-Object LastWriteTime -Descending | Select-Object -First 5 | ForEach-Object { Write-Host "Uploading $($_.Name)..." ; gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber }',
    cmd: 'pwsh -NoProfile -Command "Get-ChildItem -Path \'{PS_FOLDER}\' -File | Where-Object { $_.Name -ne \'desktop.ini\' } | Sort-Object LastWriteTime -Descending | Select-Object -First 5 | ForEach-Object { gh release upload {TAG} $_.FullName -R {OWNER}/{REPO} --clobber }"',
  },

  // Xem & xóa trên Git (6)
  {
    id: 'remote-list-assets',
    category: 'remote',
    title: 'Xem danh sách tất cả file đang có trên Release',
    description:
      'In nhanh toàn bộ tên asset đã upload lên tag hiện tại để kiểm tra xem thiếu hoặc trùng file nào.',
    ps7: 'gh release view {TAG} -R {OWNER}/{REPO} --json assets --jq \'.assets[].name\'',
    cmd: 'gh release view {TAG} -R {OWNER}/{REPO} --json assets --jq ".assets[].name"',
  },
  {
    id: 'remote-list-sizes',
    category: 'remote',
    title: 'Xem danh sách file trên Release kèm dung lượng (MB)',
    description:
      'Hiển thị rõ từng file, dung lượng MB và ngày cập nhật để dễ đối chiếu với file trên máy.',
    ps7: 'gh release view {TAG} -R {OWNER}/{REPO} --json assets --jq \'.assets[] | "\\(.name)\\t\\((.size/1048576*100|round)/100) MB\\t\\(.updatedAt)"\'',
    cmd: 'gh release view {TAG} -R {OWNER}/{REPO} --json assets --jq ".assets[] | \\(.name) — \\(.size) bytes"',
  },
  {
    id: 'remote-delete-one',
    category: 'remote',
    title: 'Xóa 1 file cụ thể khỏi Release',
    description:
      'Thay ten_file.mp4 bằng đúng tên file trên GitHub Release (dùng cờ -y để bỏ bước hỏi lại).',
    ps7: 'gh release delete-asset {TAG} "ten_file.mp4" -R {OWNER}/{REPO} -y',
    cmd: 'gh release delete-asset {TAG} "ten_file.mp4" -R {OWNER}/{REPO} -y',
  },
  {
    id: 'remote-delete-by-keyword',
    category: 'remote',
    title: 'Xóa hàng loạt file trên Release theo từ khóa',
    description:
      'Tìm mọi asset có chứa từ khóa (ví dụ: _draft hoặc .tmp) rồi xóa tự động khỏi Release hiện tại.',
    note: 'Nên thay từ khóa _draft và chạy thử lệnh xem danh sách trước khi xóa thật.',
    ps7: '$kw = "_draft"; gh release view {TAG} -R {OWNER}/{REPO} --json assets --jq \'.assets[].name\' | Where-Object { $_ -like "*$kw*" } | ForEach-Object { Write-Host "Deleting $_..." ; gh release delete-asset {TAG} $_ -R {OWNER}/{REPO} -y }',
    cmd: 'for /f "delims=" %A in (\'gh release view {TAG} -R {OWNER}/{REPO} --json assets --jq ".assets[].name" ^| findstr /I "_draft"\') do gh release delete-asset {TAG} "%A" -R {OWNER}/{REPO} -y',
  },
  {
    id: 'remote-list-releases',
    category: 'remote',
    title: 'Xem danh sách tất cả các Release & Tag của repo',
    description:
      'Kiểm tra nhanh các tag đã tạo, ngày phát hành và tag nào đang là bản mới nhất (Latest).',
    ps7: 'gh release list -R {OWNER}/{REPO}',
    cmd: 'gh release list -R {OWNER}/{REPO}',
  },
  {
    id: 'remote-create-release',
    category: 'remote',
    title: 'Tạo Release mới với Tag hiện tại',
    description:
      'Dùng khi bạn đổi sang Tag Release mới (ví dụ 2.0) và chưa tạo release đó trên GitHub.',
    ps7: 'gh release create {TAG} -R {OWNER}/{REPO} --title "Release {TAG}" --notes "Tự động tạo từ GitRelease CMD"',
    cmd: 'gh release create {TAG} -R {OWNER}/{REPO} --title "Release {TAG}" --notes "Tu dong tao tu GitRelease CMD"',
  },

  // Xem file trên máy (4)
  {
    id: 'local-list-sizes',
    category: 'local',
    title: 'Xem danh sách tất cả file trong thư mục kèm dung lượng (MB)',
    description:
      'Liệt kê gọn gàng tên file, dung lượng MB và thời gian sửa gần nhất, xếp từ lớn đến nhỏ.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' } | Sort-Object Length -Descending | Select-Object Name, @{N="MB";E={[math]::Round($_.Length/1MB,2)}}, LastWriteTime | Format-Table -AutoSize',
    cmd: 'dir /A-D /O-S "{CMD_FOLDER}"',
  },
  {
    id: 'local-find-over-2gb',
    category: 'local',
    title: 'Tìm các file lớn >= 2 GB (vượt giới hạn GitHub Release)',
    description:
      'Lọc nhanh những video nặng cần nén hoặc cắt nhỏ trước khi upload lên Release.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Length -ge 2GB } | Select-Object Name, @{N="GB";E={[math]::Round($_.Length/1GB,2)}} | Format-Table -AutoSize',
    cmd: 'for %F in ("{CMD_FOLDER}\\*") do @if %~zF GEQ 2147483648 echo %~fF (%~zF bytes)',
  },
  {
    id: 'local-summary-stats',
    category: 'local',
    title: 'Đếm tổng số file và tổng dung lượng cả thư mục',
    description:
      'Xem nhanh tổng cộng có bao nhiêu file và chiếm bao nhiêu GB trong thư mục hiện tại.',
    ps7: '$files = Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' }; $gb = [math]::Round(($files | Measure-Object Length -Sum).Sum / 1GB, 2); Write-Host "Tổng: $($files.Count) file — $gb GB"',
    cmd: 'dir /A-D "{CMD_FOLDER}" | findstr /C:"File(s)"',
  },
  {
    id: 'local-open-explorer',
    category: 'local',
    title: 'Mở nhanh thư mục hiện tại bằng File Explorer',
    description:
      'Bật trực tiếp thư mục video trên Windows Explorer để kiểm tra hoặc kéo thả file.',
    ps7: 'explorer.exe "{PS_FOLDER}"',
    cmd: 'explorer.exe "{CMD_FOLDER}"',
  },

  // Nén / cắt video (3)
  {
    id: 'video-compress-under-2gb',
    category: 'video',
    title: 'Nén video giữ hình nét bằng FFmpeg (H.264 / CRF 23)',
    description:
      'Giảm đáng kể dung lượng file .mp4 để vừa giới hạn < 2 GB mà vẫn giữ chất lượng xem tốt.',
    note: 'Thay input.mp4 và output.mp4 bằng tên video của bạn. Cần cài sẵn FFmpeg (xem nhóm Đăng nhập & cài đặt).',
    ps7: 'ffmpeg -i "{PS_FOLDER}\\input.mp4" -c:v libx264 -crf 23 -preset medium -c:a aac -b:a 128k "{PS_FOLDER}\\output.mp4"',
    cmd: 'ffmpeg -i "{CMD_FOLDER}\\input.mp4" -c:v libx264 -crf 23 -preset medium -c:a aac -b:a 128k "{CMD_FOLDER}\\output.mp4"',
  },
  {
    id: 'video-split-segments',
    category: 'video',
    title: 'Cắt video dài thành nhiều phần 20 phút (không nén lại)',
    description:
      'Tách siêu nhanh video nặng thành các phần nhỏ part_000.mp4, part_001.mp4 mà không giảm chất lượng.',
    note: 'Đổi -segment_time 1200 (20 phút = 1200 giây) tùy độ nặng video.',
    ps7: 'ffmpeg -i "{PS_FOLDER}\\input.mp4" -c copy -map 0 -segment_time 1200 -f segment -reset_timestamps 1 "{PS_FOLDER}\\part_%03d.mp4"',
    cmd: 'ffmpeg -i "{CMD_FOLDER}\\input.mp4" -c copy -map 0 -segment_time 1200 -f segment -reset_timestamps 1 "{CMD_FOLDER}\\part_%03d.mp4"',
  },
  {
    id: 'video-rename-safe',
    category: 'video',
    title: 'Đổi tên hàng loạt file bỏ khoảng trắng & ký tự đặc biệt',
    description:
      'Giúp tên file trên GitHub Release gọn gàng, sạch dấu gạch dưới (_) và tránh lỗi URL khi tải lại.',
    note: 'Thêm -WhatIf ở cuối Rename-Item nếu muốn xem trước tên mới mà chưa đổi thật.',
    ps7: 'Get-ChildItem -Path "{PS_FOLDER}" -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { $clean = ($_.BaseName -replace \'[^\\w\\-]\', \'_\' -replace \'_+\', \'_\').Trim(\'_\') + $_.Extension.ToLower(); if ($_.Name -ne $clean) { Rename-Item -LiteralPath $_.FullName -NewName $clean ; Write-Host "$($_.Name) -> $clean" } }',
    cmd: 'pwsh -NoProfile -Command "Get-ChildItem -Path \'{PS_FOLDER}\' -File | Where-Object { $_.Name -ne \'desktop.ini\' } | ForEach-Object { $c = ($_.BaseName -replace \'[^\\w\\-]\', \'_\' -replace \'_+\', \'_\').Trim(\'_\') + $_.Extension.ToLower(); if ($_.Name -ne $c) { Rename-Item -LiteralPath $_.FullName -NewName $c } }"',
  },

  // Đăng nhập & cài đặt (4)
  {
    id: 'setup-auth-login',
    category: 'setup',
    title: 'Đăng nhập GitHub CLI (gh auth login)',
    description:
      'Liên kết máy Windows với tài khoản GitHub qua trình duyệt để có quyền upload & xóa Release.',
    ps7: 'gh auth login --hostname github.com --git-protocol https --web',
    cmd: 'gh auth login --hostname github.com --git-protocol https --web',
  },
  {
    id: 'setup-auth-status',
    category: 'setup',
    title: 'Kiểm tra trạng thái đăng nhập & quyền repo',
    description:
      'Xác nhận đang đăng nhập đúng tài khoản và có đủ scope repo / workflow trước khi upload.',
    ps7: 'gh auth status',
    cmd: 'gh auth status',
  },
  {
    id: 'setup-install-winget',
    category: 'setup',
    title: 'Cài đặt GitHub CLI & FFmpeg nhanh bằng winget',
    description:
      'Cài trọn bộ 2 công cụ cần thiết cho sổ tay chỉ với 1 dòng lệnh trên Windows 10/11.',
    note: 'Cài xong nhớ tắt mở lại cửa sổ Terminal để Windows nhận lệnh gh và ffmpeg.',
    ps7: 'winget install --id GitHub.cli -e; winget install --id Gyan.FFmpeg -e',
    cmd: 'winget install --id GitHub.cli -e && winget install --id Gyan.FFmpeg -e',
  },
  {
    id: 'setup-check-versions',
    category: 'setup',
    title: 'Kiểm tra phiên bản gh, ffmpeg và PowerShell đang dùng',
    description:
      'Chẩn đoán nhanh nếu báo lỗi "is not recognized" khi chạy lệnh upload hoặc nén video.',
    ps7: 'gh --version; ffmpeg -version | Select-Object -First 1; $PSVersionTable.PSVersion.ToString()',
    cmd: 'gh --version && ffmpeg -version | findstr /B "ffmpeg version"',
  },
];

export function toPowerShellPath(rawPath: string): string {
  const trimmed = rawPath.trim() || DEFAULT_PARAMS.folder;
  return trimmed.replace(/%USERPROFILE%/gi, '$env:USERPROFILE');
}

export function toCmdPath(rawPath: string): string {
  const trimmed = rawPath.trim() || DEFAULT_PARAMS.folder;
  return trimmed.replace(/\$env:USERPROFILE/gi, '%USERPROFILE%');
}

export function renderCommandText(
  command: CommandItem,
  shell: ShellType,
  params: ReleaseParams,
): string {
  const template = shell === 'ps7' ? command.ps7 : command.cmd;
  const owner = params.owner.trim() || DEFAULT_PARAMS.owner;
  const repo = params.repo.trim() || DEFAULT_PARAMS.repo;
  const tag = params.tag.trim() || DEFAULT_PARAMS.tag;
  const psFolder = toPowerShellPath(params.folder);
  const cmdFolder = toCmdPath(params.folder);

  return template
    .replaceAll('{OWNER}', owner)
    .replaceAll('{REPO}', repo)
    .replaceAll('{TAG}', tag)
    .replaceAll('{PS_FOLDER}', psFolder)
    .replaceAll('{CMD_FOLDER}', cmdFolder)
    .replaceAll('{FOLDER}', shell === 'ps7' ? psFolder : cmdFolder);
}

export function normalizeFolderCompare(path: string): string {
  return path
    .trim()
    .replace(/\$env:USERPROFILE/gi, '%USERPROFILE%')
    .replace(/[\\/]+$/, '')
    .toLowerCase();
}
