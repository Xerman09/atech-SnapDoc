import { describe, expect, it } from 'vitest';

declare const require: (id: string) => any;
declare const process: { cwd: () => string };

const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

function collectTsxFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries: Array<{ name: string; isDirectory: () => boolean }> = fs.readdirSync(dir, {
    withFileTypes: true,
  });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

describe('React Rules of Hooks startup-crash guard', () => {
  it('never calls React hooks after a conditional early return in App.tsx or any screen/component', () => {
    const targets = [
      path.join(ROOT, 'App.tsx'),
      ...collectTsxFiles(path.join(ROOT, 'src', 'screens')),
      ...collectTsxFiles(path.join(ROOT, 'src', 'components')),
    ];

    const violations: string[] = [];
    const hookPattern =
      /^\s*(?:const|let|var)?\s*(?:[\[\]{},\w\s:=]+)?\b(?:useState|useEffect|useMemo|useCallback|useRef|useContext|useReducer|useLayoutEffect)\s*(?:<[^>]+>)?\s*\(/;

    for (const filePath of targets) {
      const lines: string[] = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      let sawTopLevelEarlyReturn = false;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Reset per top-level component function declaration
        if (/^(?:export\s+)?(?:default\s+)?function\s+[A-Z]/.test(line)) {
          sawTopLevelEarlyReturn = false;
          continue;
        }
        // Detect component-level conditional early return (`  if (...) {` followed by `    return (`)
        if (/^  if\s*\(/.test(line)) {
          const next = lines[i + 1] ?? '';
          if (/^    return\s*\(/.test(next) || /^    return\s+null;/.test(next)) {
            sawTopLevelEarlyReturn = true;
          }
        }
        // Check for component-level hook calls (`  const ... = useMemo(` or `  useEffect(`)
        if (sawTopLevelEarlyReturn && /^  \S/.test(line) && hookPattern.test(line)) {
          const rel = path.relative(ROOT, filePath);
          violations.push(`${rel}:${i + 1}: ${line.trim()}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
