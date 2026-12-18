import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ASPECT_SAFE_WIDTH = {
  "9:16": 920,
  "16:9": 1680,
  "1:1": 920,
};

const USAGE = `Usage:
  node scripts/validate-captions.mjs --captions <file> [options]

Options:
  --captions <file>          Path to Remotion Caption[] JSON file (required)
  --timeline <file>          Optional path to vo-timeline.json for duration check
  --aspect <9:16|16:9|1:1>   Target aspect ratio for safe-area check (default: 9:16)
  --combine-ms <number>      Max token grouping window in ms (default: 1200)
  --max-cps <number>         Max characters per second per page (default: 22)
  --min-hold-ms <number>     Minimum page hold duration in ms (default: 900)
  --max-chars-per-page <n>   Maximum characters per grouped page (default: 46)
  --strict                   Treat warnings as errors
  --help                     Show this help message`;

const parseArgs = (argv) => {
  const opts = {
    captions: null,
    timeline: null,
    aspect: "9:16",
    combineMs: 1200,
    maxCps: 22,
    minHoldMs: 900,
    maxCharsPerPage: 46,
    strict: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
      continue;
    }
    if (arg === "--strict") {
      opts.strict = true;
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      throw new Error(`Missing value for argument: ${arg}`);
    }
    switch (arg) {
      case "--captions":
        opts.captions = next;
        i += 1;
        break;
      case "--timeline":
        opts.timeline = next;
        i += 1;
        break;
      case "--aspect":
        if (!Object.hasOwn(ASPECT_SAFE_WIDTH, next)) {
          throw new Error(
            `Invalid --aspect "${next}". Expected 9:16, 16:9, or 1:1.`,
          );
        }
        opts.aspect = next;
        i += 1;
        break;
      case "--combine-ms":
        opts.combineMs = Number(next);
        i += 1;
        break;
      case "--max-cps":
        opts.maxCps = Number(next);
        i += 1;
        break;
      case "--min-hold-ms":
        opts.minHoldMs = Number(next);
        i += 1;
        break;
      case "--max-chars-per-page":
        opts.maxCharsPerPage = Number(next);
        i += 1;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!opts.help && !opts.captions) {
    throw new Error("Missing required --captions <file> argument.");
  }

  for (const [label, value] of [
    ["--combine-ms", opts.combineMs],
    ["--max-cps", opts.maxCps],
    ["--min-hold-ms", opts.minHoldMs],
    ["--max-chars-per-page", opts.maxCharsPerPage],
  ]) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`${label} must be a positive number.`);
    }
  }

  return opts;
};

const readJsonFile = (filePath, label) => {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`${label} file not found: ${resolved}`);
  }
  const raw = fs.readFileSync(resolved, "utf8");
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `Invalid JSON in ${label} (${resolved}): ${err instanceof Error ? err.message : String(err)}`,
    );
  }
};

const groupCaptionPages = (captions, combineMs) => {
  const pages = [];
  let currentTokens = [];
  let currentStartMs = 0;

  for (let i = 0; i < captions.length; i += 1) {
    const token = captions[i];
    const prev = currentTokens.length > 0 ? currentTokens[currentTokens.length - 1] : null;
    const shouldBreak =
      currentTokens.length === 0 ||
      Boolean(prev?.pageBreakAfter) ||
      token.startMs - currentStartMs > combineMs;

    if (shouldBreak && currentTokens.length > 0) {
      pages.push({
        startMs: currentStartMs,
        endMs: currentTokens[currentTokens.length - 1].endMs,
        tokens: currentTokens,
      });
      currentTokens = [];
    }

    if (currentTokens.length === 0) {
      currentStartMs = token.startMs;
    }
    currentTokens.push(token);
  }

  if (currentTokens.length > 0) {
    pages.push({
      startMs: currentStartMs,
      endMs: currentTokens[currentTokens.length - 1].endMs,
      tokens: currentTokens,
    });
  }

  return pages;
};

const main = () => {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[error] ${err instanceof Error ? err.message : String(err)}`);
    console.error(`\n${USAGE}`);
    process.exit(1);
  }

  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }

  const errors = [];
  const warnings = [];

  let captions;
  try {
    captions = readJsonFile(opts.captions, "captions");
  } catch (err) {
    console.error(`[error] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  if (!Array.isArray(captions) || captions.length === 0) {
    console.error("[error] Captions JSON must be a non-empty array.");
    process.exit(1);
  }

  for (let i = 0; i < captions.length; i += 1) {
    const item = captions[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`Token #${i}: expected object.`);
      continue;
    }
    if (typeof item.text !== "string" || item.text.trim().length === 0) {
      errors.push(`Token #${i}: "text" must be a non-empty string.`);
    }
    if (
      typeof item.startMs !== "number" ||
      !Number.isFinite(item.startMs) ||
      item.startMs < 0
    ) {
      errors.push(`Token #${i}: "startMs" must be a finite number >= 0.`);
    }
    if (
      typeof item.endMs !== "number" ||
      !Number.isFinite(item.endMs) ||
      item.endMs <= item.startMs
    ) {
      errors.push(`Token #${i}: "endMs" must be a finite number > startMs.`);
    }
    if (
      item.timestampMs !== null &&
      (typeof item.timestampMs !== "number" ||
        !Number.isFinite(item.timestampMs) ||
        item.timestampMs < 0)
    ) {
      errors.push(`Token #${i}: "timestampMs" must be null or finite >= 0.`);
    }
    if (
      item.confidence !== null &&
      (typeof item.confidence !== "number" ||
        !Number.isFinite(item.confidence))
    ) {
      errors.push(`Token #${i}: "confidence" must be null or finite number.`);
    }
    if (
      item.pageBreakAfter !== undefined &&
      typeof item.pageBreakAfter !== "boolean"
    ) {
      errors.push(`Token #${i}: "pageBreakAfter" must be boolean if set.`);
    }

    if (typeof item.text === "string") {
      if (i === 0 && /^\s/.test(item.text)) {
        warnings.push("Token #0 should not begin with leading whitespace.");
      }
      if (i > 0 && !item.text.startsWith(" ")) {
        errors.push(
          `Token #${i} ("${item.text}") must begin with a single leading space for @remotion/captions.`,
        );
      }
    }

    if (i > 0) {
      const prev = captions[i - 1];
      if (
        prev &&
        typeof prev.startMs === "number" &&
        typeof item.startMs === "number"
      ) {
        if (item.startMs < prev.startMs) {
          errors.push(
            `Token #${i}: non-monotonic startMs (${item.startMs} < prev ${prev.startMs}).`,
          );
        } else if (
          typeof prev.endMs === "number" &&
          item.startMs < prev.endMs - 2
        ) {
          warnings.push(
            `Token #${i}: overlaps previous token endMs (${item.startMs} < ${prev.endMs}).`,
          );
        }
      }
    }
  }

  let timelineDurationMs = null;
  if (opts.timeline) {
    try {
      const timeline = readJsonFile(opts.timeline, "timeline");
      if (
        !timeline ||
        typeof timeline !== "object" ||
        typeof timeline.durationSec !== "number" ||
        !Number.isFinite(timeline.durationSec) ||
        timeline.durationSec <= 0
      ) {
        errors.push("Timeline JSON must include a positive durationSec.");
      } else {
        timelineDurationMs = Math.round(timeline.durationSec * 1000);
        const lastEndMs = captions[captions.length - 1]?.endMs ?? 0;
        if (lastEndMs > timelineDurationMs + 250) {
          errors.push(
            `Captions end (${lastEndMs}ms) exceeds timeline duration (${timelineDurationMs}ms).`,
          );
        }
      }
      if (!Array.isArray(timeline?.beats) || timeline.beats.length === 0) {
        errors.push("Timeline JSON must include a non-empty beats array.");
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const safeWidth = ASPECT_SAFE_WIDTH[opts.aspect];
  const defaultFontSize = Math.max(
    28,
    Math.min(72, Math.round(safeWidth * 0.056)),
  );
  const twoLineCapacity =
    Math.floor((safeWidth * 0.88) / (defaultFontSize * 0.56)) * 2;
  const effectiveMaxChars = Math.min(opts.maxCharsPerPage, twoLineCapacity);

  const pages = errors.length === 0 ? groupCaptionPages(captions, opts.combineMs) : [];

  for (let p = 0; p < pages.length; p += 1) {
    const page = pages[p];
    const nextPage = p + 1 < pages.length ? pages[p + 1] : null;
    const text = page.tokens
      .map((t) => t.text)
      .join("")
      .trim();
    const charCount = text.length;
    const speechMs = Math.max(1, page.endMs - page.startMs);

    const displayEndMs = nextPage
      ? Math.min(nextPage.startMs, page.endMs + 1200)
      : timelineDurationMs !== null
        ? Math.max(page.endMs, Math.min(timelineDurationMs, page.endMs + 1200))
        : page.endMs;
    const holdMs = Math.max(speechMs, displayEndMs - page.startMs);
    const cps = charCount / (holdMs / 1000);

    if (charCount > effectiveMaxChars) {
      errors.push(
        `Page #${p + 1} ("${text}") has ${charCount} chars > limit ${effectiveMaxChars} for ${opts.aspect} safe width (${safeWidth}px).`,
      );
    }

    if (cps > opts.maxCps) {
      errors.push(
        `Page #${p + 1} ("${text}") reading speed ${cps.toFixed(1)} CPS > max ${opts.maxCps} CPS.`,
      );
    }

    if (holdMs < opts.minHoldMs) {
      const msg = `Page #${p + 1} ("${text}") hold ${Math.round(holdMs)}ms < min ${opts.minHoldMs}ms.`;
      if (nextPage || holdMs < 500) {
        errors.push(msg);
      } else {
        warnings.push(`${msg} (final trailing page)`);
      }
    }
  }

  for (const warning of warnings) {
    console.warn(`[warn] ${warning}`);
  }
  for (const error of errors) {
    console.error(`[error] ${error}`);
  }

  const hasFailures = errors.length > 0 || (opts.strict && warnings.length > 0);
  if (hasFailures) {
    console.error(
      `Caption QA FAILED (${errors.length} error(s), ${warnings.length} warning(s)).`,
    );
    process.exit(1);
  }

  console.log(
    `Caption QA PASSED: ${captions.length} token(s), ${pages.length} page(s), aspect ${opts.aspect} (safeWidth=${safeWidth}px, maxChars=${effectiveMaxChars}, warnings=${warnings.length}).`,
  );
};

main();
