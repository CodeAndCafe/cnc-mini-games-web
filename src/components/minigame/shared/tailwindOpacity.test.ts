import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(process.cwd(), 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.')
      ? [full]
      : [];
  });
}

// Tailwind 3 only has opacity steps of 5. Anything else (bg-slate-950/92) silently
// generates no CSS, which left white text on a pale background.
test('color opacity classes use steps Tailwind really generates', () => {
  const bad = sourceFiles(ROOT).flatMap((file) =>
    (
      readFileSync(file, 'utf8').match(
        /\b(?:bg|text|border|from|via|to|ring|shadow|divide)-(?:black|white|[a-z]+-\d{2,3})\/\d+\b/g,
      ) ?? []
    )
      .filter((name) => Number(name.split('/')[1]) % 5 !== 0)
      .map((name) => `${path.relative(ROOT, file)}: ${name}`),
  );
  assert.deepEqual(bad, []);
});
