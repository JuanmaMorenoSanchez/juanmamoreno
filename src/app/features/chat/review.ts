/**
 * Turning a model's reply into reviewable file writes.
 *
 * The /code model is asked to emit a changed file as one fenced block whose
 * opening fence carries the file's path (``` `src/app/foo.ts`). This reads those
 * blocks back out, and diffs each against the file as it is now, so a change is
 * seen before it is written. Pure, so the tests drive it without a browser.
 */

/** One line of a diff: unchanged, removed, or added. */
export interface DiffLine {
  sign: ' ' | '-' | '+';
  text: string;
}

/** A file the model wants written, as parsed from its reply. */
export interface ProposedWrite {
  path: string;
  content: string;
}

/**
 * The path-tagged code blocks in a reply, one per file, last block per path wins.
 *
 * A block counts as a write when its info string looks like a file path — it is
 * a known repository file, or it carries a directory (a `/`). So a plain
 * ``` `ts` or ``` `bash` fence is left as prose, not mistaken for a write.
 */
export function proposalsFrom(reply: string, known: ReadonlySet<string>): ProposedWrite[] {
  const fence = /```([^\n]*)\r?\n([\s\S]*?)```/g;
  const byPath = new Map<string, ProposedWrite>();
  let match: RegExpExecArray | null;
  while ((match = fence.exec(reply))) {
    const info = match[1].trim();
    if (!info || info.includes(' ') || !(known.has(info) || info.includes('/'))) continue;
    byPath.set(info, { path: info, content: match[2].replace(/\r?\n$/, '') });
  }
  return [...byPath.values()];
}

/**
 * A line-by-line diff of `before` into `after`, by longest common subsequence.
 *
 * O(m·n) in time and memory, which is why the caller caps it by line count:
 * shortcut: fine for source files, too costly for a very long generated file;
 * raise or switch to Myers if that ever bites.
 */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before.length ? before.split('\n') : [];
  const b = after.length ? after.split('\n') : [];
  const m = a.length;
  const n = b.length;
  const lcs: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ sign: ' ', text: a[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ sign: '-', text: a[i++] });
    } else {
      out.push({ sign: '+', text: b[j++] });
    }
  }
  while (i < m) out.push({ sign: '-', text: a[i++] });
  while (j < n) out.push({ sign: '+', text: b[j++] });
  return out;
}
