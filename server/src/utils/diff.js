const AppError = require('./AppError');

const MAX_DIFF_LINES = 1500;

function splitLines(text) {
  if (!text) return [];
  return String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

/**
 * Compute an LCS-based line diff between two texts (capped at 1500 lines per side).
 * Returns grouped hunks of `{ type: 'unchanged' | 'removed' | 'added', lines, leftStart, rightStart }`
 * along with flat line entries and summary stats.
 */
function computeLineDiff(leftText, rightText, maxLines = MAX_DIFF_LINES) {
  const leftLines = splitLines(leftText);
  const rightLines = splitLines(rightText);

  if (leftLines.length > maxLines || rightLines.length > maxLines) {
    throw new AppError(
      400,
      'DIFF_LIMIT_EXCEEDED',
      `Diff is limited to ${maxLines} lines per resume`
    );
  }

  // Trim matching prefix and suffix to keep DP matrix minimal
  let prefix = 0;
  while (
    prefix < leftLines.length &&
    prefix < rightLines.length &&
    leftLines[prefix] === rightLines[prefix]
  ) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < leftLines.length - prefix &&
    suffix < rightLines.length - prefix &&
    leftLines[leftLines.length - 1 - suffix] === rightLines[rightLines.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const midLeft = leftLines.slice(prefix, leftLines.length - suffix);
  const midRight = rightLines.slice(prefix, rightLines.length - suffix);
  const m = midLeft.length;
  const n = midRight.length;

  const ops = [];

  for (let i = 0; i < prefix; i += 1) {
    ops.push({ type: 'unchanged', text: leftLines[i], leftLine: i + 1, rightLine: i + 1 });
  }

  if (m > 0 || n > 0) {
    if (m === 0) {
      for (let j = 0; j < n; j += 1) {
        ops.push({ type: 'added', text: midRight[j], leftLine: null, rightLine: prefix + j + 1 });
      }
    } else if (n === 0) {
      for (let i = 0; i < m; i += 1) {
        ops.push({ type: 'removed', text: midLeft[i], leftLine: prefix + i + 1, rightLine: null });
      }
    } else {
      const cols = n + 1;
      const dp = new Uint16Array((m + 1) * cols);

      for (let i = m - 1; i >= 0; i -= 1) {
        const rowOffset = i * cols;
        const nextRowOffset = (i + 1) * cols;
        for (let j = n - 1; j >= 0; j -= 1) {
          if (midLeft[i] === midRight[j]) {
            dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
          } else {
            const down = dp[nextRowOffset + j];
            const right = dp[rowOffset + j + 1];
            dp[rowOffset + j] = down >= right ? down : right;
          }
        }
      }

      let i = 0;
      let j = 0;
      while (i < m && j < n) {
        if (midLeft[i] === midRight[j]) {
          ops.push({
            type: 'unchanged',
            text: midLeft[i],
            leftLine: prefix + i + 1,
            rightLine: prefix + j + 1,
          });
          i += 1;
          j += 1;
        } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
          ops.push({
            type: 'removed',
            text: midLeft[i],
            leftLine: prefix + i + 1,
            rightLine: null,
          });
          i += 1;
        } else {
          ops.push({
            type: 'added',
            text: midRight[j],
            leftLine: null,
            rightLine: prefix + j + 1,
          });
          j += 1;
        }
      }

      while (i < m) {
        ops.push({
          type: 'removed',
          text: midLeft[i],
          leftLine: prefix + i + 1,
          rightLine: null,
        });
        i += 1;
      }

      while (j < n) {
        ops.push({
          type: 'added',
          text: midRight[j],
          leftLine: null,
          rightLine: prefix + j + 1,
        });
        j += 1;
      }
    }
  }

  const leftSuffixStart = leftLines.length - suffix;
  const rightSuffixStart = rightLines.length - suffix;
  for (let s = 0; s < suffix; s += 1) {
    ops.push({
      type: 'unchanged',
      text: leftLines[leftSuffixStart + s],
      leftLine: leftSuffixStart + s + 1,
      rightLine: rightSuffixStart + s + 1,
    });
  }

  const hunks = [];
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  for (const op of ops) {
    if (op.type === 'added') added += 1;
    else if (op.type === 'removed') removed += 1;
    else unchanged += 1;

    const last = hunks[hunks.length - 1];
    if (last && last.type === op.type) {
      last.lines.push(op.text);
    } else {
      hunks.push({
        type: op.type,
        leftStart: op.leftLine,
        rightStart: op.rightLine,
        lines: [op.text],
      });
    }
  }

  return {
    hunks,
    stats: {
      added,
      removed,
      unchanged,
      leftTotal: leftLines.length,
      rightTotal: rightLines.length,
    },
  };
}

module.exports = {
  MAX_DIFF_LINES,
  splitLines,
  computeLineDiff,
};
