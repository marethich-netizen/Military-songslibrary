param(
    [Parameter(Mandatory = $true)][string]$InputDirectory,
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$source = [System.IO.Path]::GetFullPath($InputDirectory).TrimEnd('\', '/')
$destination = [System.IO.Path]::GetFullPath($OutputDirectory)
if (-not [System.IO.Directory]::Exists($source)) { throw '入力フォルダがありません。' }
if ($destination.StartsWith($source + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase) -or $destination.Equals($source, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw '出力先は入力フォルダの外に指定してください。'
}
if ([System.IO.Directory]::Exists($destination) -and [System.IO.Directory]::GetFileSystemEntries($destination).Length -gt 0) {
    throw '出力先には空のフォルダを指定してください。'
}
[System.IO.Directory]::CreateDirectory($destination) | Out-Null

$limit = 25000000L
$files = @(Get-ChildItem -LiteralPath $source -File -Recurse -Filter '*.mp3' | Sort-Object Length -Descending)
if ($files.Count -eq 0) { throw 'MP3 が見つかりません。' }
$groups = New-Object 'System.Collections.Generic.List[object]'
foreach ($file in $files) {
    $relative = $file.FullName.Substring($source.Length).TrimStart('\', '/').Replace('\', '/')
    $estimated = [long]$file.Length + 256 + 2 * [System.Text.Encoding]::UTF8.GetByteCount($relative)
    if ($estimated + 1024 -gt $limit) { throw ('1曲が25 MBに収まりません。曲を短くするか容量を小さくしてください。 ' + $file.Name) }
    $group = $null
    foreach ($candidate in $groups) {
        if ($candidate.Bytes + $estimated + 1024 -le $limit) { $group = $candidate; break }
    }
    if ($null -eq $group) {
        $group = [pscustomobject]@{ Bytes = 0L; Files = (New-Object 'System.Collections.Generic.List[object]') }
        $groups.Add($group)
    }
    $group.Files.Add([pscustomobject]@{ Path = $file.FullName; Name = $relative })
    $group.Bytes += $estimated
}
for ($i = 0; $i -lt $groups.Count; $i++) {
    $archivePath = Join-Path $destination ('music-{0:D2}.zip' -f ($i + 1))
    $archive = [System.IO.Compression.ZipFile]::Open($archivePath, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $groups[$i].Files) {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.Path, $file.Name, [System.IO.Compression.CompressionLevel]::NoCompression) | Out-Null
        }
    } finally { $archive.Dispose() }
    if ((Get-Item -LiteralPath $archivePath).Length -gt $limit) { throw ('ZIP が25 MBを超えました。 ' + $archivePath) }
    Write-Output $archivePath
}
