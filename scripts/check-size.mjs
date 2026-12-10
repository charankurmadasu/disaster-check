import fs from 'node:fs';
import path from 'node:path';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const IGNORED_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'out',
  '.vercel',
  'coverage',
]);

const rootDir = process.cwd();
let totalBytes = 0;
let fileCount = 0;
const oversizedFiles = [];
const largestFiles = [];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile()) {
      const stats = fs.statSync(fullPath);
      const relPath = path.relative(rootDir, fullPath);
      totalBytes += stats.size;
      fileCount += 1;
      largestFiles.push({ path: relPath, size: stats.size });
      if (stats.size >= MAX_BYTES) {
        oversizedFiles.push({ path: relPath, size: stats.size });
      }
    }
  }
}

walk(rootDir);
largestFiles.sort((a, b) => b.size - a.size);

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

console.log('=== Repository Size Check ===');
console.log(`Scanned files (excluding ignored dirs): ${fileCount}`);
console.log(`Total repository size: ${formatBytes(totalBytes)} / 10.00 MB limit`);
console.log('\nTop 5 largest files:');
for (const file of largestFiles.slice(0, 5)) {
  console.log(`  - ${file.path}: ${formatBytes(file.size)}`);
}

if (oversizedFiles.length > 0) {
  console.error('\nERROR: Files >= 10 MB found:');
  for (const file of oversizedFiles) {
    console.error(`  - ${file.path}: ${formatBytes(file.size)}`);
  }
  process.exit(1);
}

if (totalBytes >= MAX_BYTES) {
  console.error(`\nERROR: Total repository size (${formatBytes(totalBytes)}) >= 10 MB limit.`);
  process.exit(1);
}

console.log('\nPASS: All files and total repository size are under 10 MB.');
