/**
 * Small line-level diff for the version history view.
 * Uses an LCS table for typical notes and a prefix/suffix fallback for huge
 * documents so the UI never blocks on a quadratic allocation.
 */
export function diffLines(before, after) {
  const a = String(before ?? '').split('\n');
  const b = String(after ?? '').split('\n');
  const m = a.length;
  const n = b.length;
  if (m * n > 4_000_000) {
    let start = 0;
    while (start < m && start < n && a[start] === b[start]) start += 1;
    let endA = m - 1;
    let endB = n - 1;
    while (endA >= start && endB >= start && a[endA] === b[endB]) {
      endA -= 1;
      endB -= 1;
    }
    const ops = [];
    for (let i = 0; i < start; i++) ops.push({type: 'same', text: a[i]});
    for (let i = start; i <= endA; i++) ops.push({type: 'remove', text: a[i]});
    for (let i = start; i <= endB; i++) ops.push({type: 'add', text: b[i]});
    for (let i = endA + 1; i < m; i++) ops.push({type: 'same', text: a[i]});
    return ops;
  }
  const width = n + 1;
  const dp = new Uint32Array((m + 1) * (n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i * width + j] =
        a[i] === b[j]
          ? 1 + dp[(i + 1) * width + j + 1]
          : Math.max(dp[(i + 1) * width + j], dp[i * width + j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({type: 'same', text: a[i]});
      i += 1;
      j += 1;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + j + 1]) {
      ops.push({type: 'remove', text: a[i]});
      i += 1;
    } else {
      ops.push({type: 'add', text: b[j]});
      j += 1;
    }
  }
  while (i < m) ops.push({type: 'remove', text: a[i++]});
  while (j < n) ops.push({type: 'add', text: b[j++]});
  return ops;
}
