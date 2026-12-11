import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outZip = path.join(rootDir, 'oriana-web-bundle.zip');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('❌ dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

if (process.platform === 'win32') {
  // Build standard forward-slash ZIP entries compatible with Android/Linux unzip
  const psScript = `
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$src = (Resolve-Path '${distDir.replace(/'/g, "''")}').Path
$zip = [System.IO.Compression.ZipFile]::Open('${outZip.replace(/'/g, "''")}', [System.IO.Compression.ZipArchiveMode]::Create)
try {
  Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($src.Length + 1).Replace('\\', '/')
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
} finally {
  $zip.Dispose()
}
`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-r', outZip, '.'], { cwd: distDir, stdio: 'inherit' });
}

const stat = fs.statSync(outZip);
const kb = (stat.size / 1024).toFixed(1);
console.log(`✅ Created OTA bundle: ${outZip} (${kb} KB)`);
