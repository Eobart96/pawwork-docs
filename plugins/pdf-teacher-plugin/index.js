/**
 * PDF Teacher — Host half.
 *
 * Teacher-review layer for filled PDF workbooks. It reads the answer
 * sidecar written by pdf-answers-plugin (`<pdf>.answers.json`) without
 * modifying it, stores verdicts in `<pdf>.teacher.json`, and builds a
 * separate `<name>.checked.pdf` from the current PDF plus active teacher
 * marks. The original PDF and its answers sidecar stay untouched.
 */
import { createHash, randomUUID } from 'node:crypto';
import { promises as fsp } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PDFDocument, rgb, degrees, LineCapStyle } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const require = createRequire(import.meta.url);
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_FILE = path.join(PLUGIN_DIR, 'assets', 'fonts', 'DejaVuSans.ttf');
const STATE_SUFFIX = '.teacher.json';
const ANSWERS_SUFFIX = '.answers.json';
const CHECKED_SUFFIX = '.checked.pdf';
const REPORT_SUFFIX = '.teacher-report.md';
const API_PREFIX = '/pdf-teacher';
const TEACHER_VERSION = 1;
const MAX_MARKS = 2000;
const MAX_ANSWER = 4000;
const MAX_CORRECTION = 2000;
const MAX_COMMENT = 2000;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_PAGE_IMAGES = 8;
const DEFAULT_IMAGE_SCALE = 1.5;
const MIN_IMAGE_SCALE = 0.5;
const MAX_IMAGE_SCALE = 3;
const IMAGE_DIR_NAME = '.pdf-teacher-pages';
const GRID_STEP = 50;
const GRID_LABEL_STEP = 100;
const GRID_MARGIN = 3;

const VERDICTS = ['correct', 'wrong', 'partial', 'missing', 'unknown'];
const STORED_STATUSES = ['active', 'stale', 'resolved'];
const INPUT_STATUSES = ['active', 'resolved'];
const SEVERITIES = ['error', 'warning', 'info', 'success'];
const COLORS = {
  red: rgb(0.78, 0.15, 0.13),
  green: rgb(0.13, 0.50, 0.29),
  orange: rgb(0.82, 0.40, 0.08),
  grey: rgb(0.43, 0.47, 0.53),
  leader: rgb(0.72, 0.20, 0.17),
};
const VERDICT_LABELS = {
  correct: 'правильно',
  wrong: 'неправильно',
  partial: 'частично',
  missing: 'не заполнено',
  unknown: 'не удалось проверить',
};
const VERDICT_FALLBACK_TEXT = {
  correct: 'Верно',
  wrong: 'Ошибка',
  partial: 'Частично',
  missing: 'Нет ответа',
  unknown: 'Проверить',
};

/** Tool, Agent/workspace lookups, and the Web carrier that serves the review panel. */
export const inject = ['tools', 'agents', 'workingDirectory', 'webServer', 'connection'];

/**
 * @param ctx - registrant context carrying the tool registry and Web carrier.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.tools.register(createTool(ctx)), 'pdf-teacher: pdf_teacher tool');
  registerRoutes(ctx, ctx);
}

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function messageOf(error) {
  return error instanceof Error && error.message ? error.message : String(error);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256Text(text) {
  return createHash('sha256').update(String(text), 'utf8').digest('hex');
}

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').trim().slice(0, maxLength);
}

function requirePositiveInt(value, field) {
  if (!Number.isInteger(value) || value < 1) throw new Error(`${field}: ожидается целое число больше нуля.`);
  return value;
}

function normalizePageList(raw) {
  if (!Array.isArray(raw)) return [];
  const pages = [];
  for (const value of raw) {
    if (Number.isInteger(value) && value > 0 && !pages.includes(value)) pages.push(value);
  }
  return pages;
}

async function fileExists(file) {
  try {
    await fsp.access(file);
    return true;
  } catch {
    return false;
  }
}

async function fileStampOf(absPdf) {
  const stat = await fsp.stat(absPdf);
  return `${stat.mtimeMs}:${stat.size}`;
}

async function removeFileIfExists(file) {
  try {
    await fsp.unlink(file);
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error;
  }
}

async function writeAtomic(file, data) {
  const temp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fsp.writeFile(temp, data);
    await fsp.rename(temp, file);
  } catch (error) {
    try {
      await fsp.unlink(temp);
    } catch {}
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Paths and authority
// ---------------------------------------------------------------------------

async function resolvePdfFile(cwd, inputPath) {
  if (typeof inputPath !== 'string' || inputPath.trim() === '') throw new Error('Укажите путь к PDF.');
  const lexical = path.resolve(cwd, inputPath);
  if (path.extname(lexical).toLowerCase() !== '.pdf') throw new Error(`Ожидается файл .pdf: ${inputPath}`);
  const stat = await fsp.stat(lexical).catch(() => undefined);
  if (!stat || !stat.isFile()) throw new Error(`Файл не найден: ${inputPath}`);
  const realPdf = await fsp.realpath(lexical);
  return { abs: realPdf, rel: inputPath };
}

function sessionCwd(hostCtx, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') throw new Error('Не указана сессия.');
  const agent = hostCtx.agents.get(sessionId);
  if (!agent) throw new Error('Сессия не найдена или закрыта. Откройте файл в правой панели заново.');
  return hostCtx.workingDirectory.get(agent.session);
}

async function toolCwd(hostCtx, exec) {
  if (!exec || !exec.agent) throw new Error('pdf_teacher доступен только агенту с рабочей папкой.');
  return hostCtx.workingDirectory.ensure(exec.agent, exec.signal);
}

function checkedPathFor(absPdf) {
  const dir = path.dirname(absPdf);
  const base = path.basename(absPdf).replace(/\.pdf$/i, '');
  return path.join(dir, `${base}${CHECKED_SUFFIX}`);
}

function reportPathFor(absPdf) {
  const dir = path.dirname(absPdf);
  const base = path.basename(absPdf).replace(/\.pdf$/i, '');
  return path.join(dir, `${base}${REPORT_SUFFIX}`);
}

function answersPathFor(absPdf) {
  return absPdf + ANSWERS_SUFFIX;
}

function teacherStatePathFor(absPdf) {
  return absPdf + STATE_SUFFIX;
}

// ---------------------------------------------------------------------------
// Teacher state
// ---------------------------------------------------------------------------

function emptyTeacherState() {
  return {
    version: TEACHER_VERSION,
    settings: { showCorrectMarks: true },
    marks: [],
    lastApply: null,
  };
}

function sanitizeSettings(raw) {
  const showCorrectMarks = raw && typeof raw === 'object' && raw.showCorrectMarks === false ? false : true;
  return { showCorrectMarks };
}

function normalizeRect(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!finiteNumber(raw.x) || !finiteNumber(raw.y) || !finiteNumber(raw.width) || !finiteNumber(raw.height)) return null;
  if (raw.width <= 0 || raw.height <= 0) return null;
  return {
    x: round2(clampNumber(raw.x, -100000, 100000)),
    y: round2(clampNumber(raw.y, -100000, 100000)),
    width: round2(clampNumber(raw.width, 0.5, 10000)),
    height: round2(clampNumber(raw.height, 0.5, 10000)),
  };
}

function defaultSeverity(verdict) {
  if (verdict === 'correct') return 'success';
  if (verdict === 'wrong' || verdict === 'missing') return 'error';
  if (verdict === 'partial') return 'warning';
  return 'info';
}

function sanitizeAnchor(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.kind === 'answer' && typeof raw.answerId === 'string' && raw.answerId.trim() !== '') {
    return { kind: 'answer', answerId: raw.answerId.trim().slice(0, 100) };
  }
  if (raw.kind === 'free') return { kind: 'free' };
  return null;
}

function sanitizeTeacherMark(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim().slice(0, 100) : randomUUID();
  const anchor = sanitizeAnchor(raw.anchor);
  if (!anchor) return null;
  const verdict = typeof raw.verdict === 'string' && VERDICTS.includes(raw.verdict) ? raw.verdict : null;
  if (!verdict) return null;
  const rect = normalizeRect(raw.rect);
  if (!rect) return null;
  const status = typeof raw.status === 'string' && STORED_STATUSES.includes(raw.status) ? raw.status : 'active';
  const severity = typeof raw.severity === 'string' && SEVERITIES.includes(raw.severity)
    ? raw.severity
    : defaultSeverity(verdict);
  return {
    id,
    page: Number.isInteger(raw.page) && raw.page > 0 ? raw.page : 1,
    anchor,
    rect,
    verdict,
    answerSnapshot: anchor.kind === 'answer' ? normalizeText(raw.answerSnapshot, MAX_ANSWER) : null,
    correction: normalizeText(raw.correction, MAX_CORRECTION),
    comment: normalizeText(raw.comment, MAX_COMMENT),
    severity,
    status,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso(),
  };
}

function sanitizeLastApply(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return {
    at: typeof raw.at === 'string' ? raw.at : null,
    checkedPath: typeof raw.checkedPath === 'string' ? raw.checkedPath : null,
    sourceFileStamp: typeof raw.sourceFileStamp === 'string' ? raw.sourceFileStamp : null,
    sourceSha256: typeof raw.sourceSha256 === 'string' ? raw.sourceSha256 : null,
    signature: typeof raw.signature === 'string' ? raw.signature : null,
    marksRendered: Number.isInteger(raw.marksRendered) ? raw.marksRendered : 0,
    staleSkipped: Number.isInteger(raw.staleSkipped) ? raw.staleSkipped : 0,
    hiddenCorrect: Number.isInteger(raw.hiddenCorrect) ? raw.hiddenCorrect : 0,
  };
}

async function readTeacherState(absPdf) {
  let raw;
  try {
    raw = await fsp.readFile(teacherStatePathFor(absPdf), 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return emptyTeacherState();
    throw error;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Файл проверки повреждён: некорректный JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Файл проверки повреждён.');
  if (data.version !== TEACHER_VERSION) throw new Error('Неподдерживаемая версия файла проверки.');
  const marks = Array.isArray(data.marks)
    ? data.marks.map(sanitizeTeacherMark).filter(Boolean).slice(0, MAX_MARKS)
    : [];
  return {
    version: TEACHER_VERSION,
    settings: sanitizeSettings(data.settings),
    marks,
    lastApply: sanitizeLastApply(data.lastApply),
  };
}

async function writeTeacherState(absPdf, state) {
  await writeAtomic(
    teacherStatePathFor(absPdf),
    `${JSON.stringify({ ...state, version: TEACHER_VERSION }, null, 2)}\n`,
  );
}

// ---------------------------------------------------------------------------
// Answer sidecar of pdf-answers-plugin (read-only for this plugin)
// ---------------------------------------------------------------------------

function sanitizeAnswer(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || raw.id.trim() === '') return null;
  const answer = normalizeText(raw.answer, MAX_ANSWER);
  const bakedAnswer = typeof raw.bakedAnswer === 'string' ? raw.bakedAnswer : null;
  return {
    id: raw.id.trim().slice(0, 100),
    page: Number.isInteger(raw.page) && raw.page > 0 ? raw.page : 1,
    x: finiteNumber(raw.x) ? round2(raw.x) : 0,
    y: finiteNumber(raw.y) ? round2(raw.y) : 0,
    width: finiteNumber(raw.width) ? clampNumber(raw.width, 20, 2000) : 200,
    fontSize: finiteNumber(raw.fontSize) ? clampNumber(raw.fontSize, 4, 72) : 12,
    note: normalizeText(raw.note, 2000),
    answer,
    context: normalizeText(raw.context, 1200),
    applied: answer !== '' && bakedAnswer === answer,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

function sortAnswers(answers) {
  return [...answers].sort((left, right) => left.page - right.page
    || right.y - left.y
    || right.x - left.x
    || String(left.createdAt).localeCompare(String(right.createdAt))
    || left.id.localeCompare(right.id));
}

async function readAnswers(absPdf) {
  let raw;
  try {
    raw = await fsp.readFile(answersPathFor(absPdf), 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return { exists: false, answers: [] };
    throw error;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Файл ответов повреждён: некорректный JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.marks)) {
    throw new Error('Файл ответов повреждён.');
  }
  const answers = data.marks.map(sanitizeAnswer).filter(Boolean);
  return { exists: true, answers: sortAnswers(answers) };
}

// ---------------------------------------------------------------------------
// Staleness, stats, signatures
// ---------------------------------------------------------------------------

function syncTeacherStateWithAnswers(state, answers) {
  let changed = false;
  const byId = new Map(answers.map((answer) => [answer.id, answer]));
  const now = nowIso();
  for (const mark of state.marks) {
    if (mark.anchor.kind !== 'answer') continue;
    const answer = byId.get(mark.anchor.answerId);
    if (!answer) {
      if (mark.status === 'active') {
        mark.status = 'stale';
        mark.updatedAt = now;
        changed = true;
      }
      continue;
    }
    if (mark.status === 'active' && mark.answerSnapshot !== answer.answer) {
      mark.status = 'stale';
      mark.updatedAt = now;
      changed = true;
    }
  }
  return changed;
}

function sortTeacherMarks(marks) {
  return [...marks].sort((left, right) => left.page - right.page
    || (right.rect.y + right.rect.height) - (left.rect.y + left.rect.height)
    || right.rect.x - left.rect.x
    || String(left.createdAt).localeCompare(String(right.createdAt))
    || left.id.localeCompare(right.id));
}

function publicTeacherMark(mark) {
  return {
    id: mark.id,
    page: mark.page,
    anchor: mark.anchor,
    rect: mark.rect,
    verdict: mark.verdict,
    answerSnapshot: mark.answerSnapshot,
    correction: mark.correction,
    comment: mark.comment,
    severity: mark.severity,
    status: mark.status,
    createdAt: mark.createdAt,
    updatedAt: mark.updatedAt,
  };
}

function activeAnswerMarksByAnswer(state) {
  const chosen = new Map();
  for (const mark of state.marks) {
    if (mark.status !== 'active' || mark.anchor.kind !== 'answer') continue;
    const existing = chosen.get(mark.anchor.answerId);
    if (!existing || String(mark.updatedAt).localeCompare(String(existing.updatedAt)) > 0) {
      chosen.set(mark.anchor.answerId, mark);
    }
  }
  return chosen;
}

function allAnswerMarksByAnswer(state) {
  const chosen = new Map();
  for (const mark of state.marks) {
    if (mark.anchor.kind !== 'answer') continue;
    const existing = chosen.get(mark.anchor.answerId);
    if (!existing) {
      chosen.set(mark.anchor.answerId, mark);
      continue;
    }
    const rank = (entry) => (entry.status === 'active' ? 3 : entry.status === 'stale' ? 2 : 1);
    if (rank(mark) > rank(existing)
      || (rank(mark) === rank(existing) && String(mark.updatedAt).localeCompare(String(existing.updatedAt)) > 0)) {
      chosen.set(mark.anchor.answerId, mark);
    }
  }
  return chosen;
}

function computeStats(state, answers) {
  const activeByAnswer = activeAnswerMarksByAnswer(state);
  const answerIds = new Set(answers.map((answer) => answer.id));
  let correct = 0;
  let wrong = 0;
  let partial = 0;
  let missing = 0;
  let unknown = 0;
  for (const [answerId, mark] of activeByAnswer) {
    if (!answerIds.has(answerId)) continue;
    if (mark.verdict === 'correct') correct += 1;
    else if (mark.verdict === 'wrong') wrong += 1;
    else if (mark.verdict === 'partial') partial += 1;
    else if (mark.verdict === 'missing') missing += 1;
    else if (mark.verdict === 'unknown') unknown += 1;
  }
  const checked = correct + wrong + partial + missing;
  let staleMarks = 0;
  let resolvedMarks = 0;
  let activeMarks = 0;
  let freeActive = 0;
  for (const mark of state.marks) {
    if (mark.status === 'stale') staleMarks += 1;
    else if (mark.status === 'resolved') resolvedMarks += 1;
    else if (mark.status === 'active') {
      activeMarks += 1;
      if (mark.anchor.kind === 'free') freeActive += 1;
    }
  }
  return {
    answers: answers.length,
    checked,
    correct,
    wrong,
    missing,
    partial,
    unknown,
    errors: wrong + missing,
    unchecked: answers.length - checked,
    activeMarks,
    freeActive,
    staleMarks,
    resolvedMarks,
  };
}

function publicAnswers(answers, state) {
  const byAnswer = allAnswerMarksByAnswer(state);
  return answers.map((answer) => {
    const mark = byAnswer.get(answer.id) || null;
    return {
      id: answer.id,
      page: answer.page,
      x: answer.x,
      y: answer.y,
      width: answer.width,
      fontSize: answer.fontSize,
      answer: answer.answer,
      applied: answer.applied,
      note: answer.note,
      context: answer.context,
      verdict: mark ? mark.verdict : null,
      verdictStatus: mark ? mark.status : null,
      verdictId: mark ? mark.id : null,
    };
  });
}

function teacherSignature(state) {
  const marks = [...state.marks].sort((left, right) => left.id.localeCompare(right.id)).map((mark) => ({
    id: mark.id,
    page: mark.page,
    anchor: mark.anchor,
    rect: mark.rect,
    verdict: mark.verdict,
    answerSnapshot: mark.answerSnapshot,
    correction: mark.correction,
    comment: mark.comment,
    severity: mark.severity,
    status: mark.status,
  }));
  return sha256Text(JSON.stringify({ settings: state.settings, marks }));
}

// ---------------------------------------------------------------------------
// PDF metadata, font metrics and answer layout
// ---------------------------------------------------------------------------

const metadataCache = new Map();

async function readPdfMetadata(target) {
  const stamp = await fileStampOf(target.abs);
  const cached = metadataCache.get(target.abs);
  if (cached && cached.stamp === stamp) return cached;
  const bytes = await fsp.readFile(target.abs);
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error('Не удалось открыть PDF: файл повреждён или защищён паролем.');
  }
  const sizes = doc.getPages().map((page) => page.getSize());
  const meta = {
    stamp,
    pageCount: sizes.length,
    sizes,
    sourceSha256: sha256(bytes),
  };
  metadataCache.set(target.abs, meta);
  if (metadataCache.size > 6) {
    const firstKey = metadataCache.keys().next().value;
    if (firstKey && firstKey !== target.abs) metadataCache.delete(firstKey);
  }
  return meta;
}

async function readFontBytes() {
  return fsp.readFile(FONT_FILE);
}

let fontMetricsPromise = null;
async function getFontMetrics() {
  if (!fontMetricsPromise) {
    fontMetricsPromise = (async () => {
      const doc = await PDFDocument.create();
      doc.registerFontkit(fontkit);
      const font = await doc.embedFont(await readFontBytes(), { subset: true });
      return font;
    })();
  }
  return fontMetricsPromise;
}

function wrapTeacherText(text, font, size, maxWidth) {
  const paragraphs = String(text).replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  for (const paragraph of paragraphs) {
    if (paragraph.trim() === '') {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line === '' ? word : `${line} ${word}`;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line !== '') {
        lines.push(line);
        line = '';
      }
      let chunk = '';
      for (const character of Array.from(word)) {
        const next = chunk + character;
        if (chunk !== '' && font.widthOfTextAtSize(next, size) > maxWidth) {
          lines.push(chunk);
          chunk = character;
        } else {
          chunk = next;
        }
      }
      line = chunk;
    }
    lines.push(line);
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.length > 0 ? lines : [' '];
}

function fitTeacherAnswer(answer, font, pageWidth, pageHeight) {
  const margin = 10;
  let x = clampNumber(finiteNumber(answer.x) ? answer.x : margin, margin, Math.max(margin, pageWidth - margin - 20));
  let width = finiteNumber(answer.width) ? answer.width : Math.min(260, pageWidth - x - margin);
  width = clampNumber(width, 20, Math.max(20, pageWidth - x - margin));
  let size = finiteNumber(answer.fontSize) ? clampNumber(answer.fontSize, 6, 48) : 12;
  let lines;
  let lineHeight;
  let firstBaseline;
  let truncated = false;
  for (;;) {
    lines = wrapTeacherText(answer.answer, font, size, width);
    lineHeight = size * 1.2;
    const maxFirst = pageHeight - margin - size * 0.9;
    const minLast = margin + size * 0.25;
    const maxLines = Math.max(1, Math.floor((maxFirst - minLast) / lineHeight) + 1);
    if (lines.length > maxLines) {
      if (size > 6) {
        size = Math.max(6, size * 0.9);
        continue;
      }
      lines = lines.slice(0, maxLines);
      let last = lines[lines.length - 1] ?? '';
      while (last.length > 1 && font.widthOfTextAtSize(`${last}…`, size) > width) last = last.slice(0, -1);
      lines[lines.length - 1] = `${last}…`;
      truncated = true;
    }
    const requested = finiteNumber(answer.y) ? answer.y : pageHeight - margin - size * 0.9;
    firstBaseline = clampNumber(requested, minLast + (lines.length - 1) * lineHeight, maxFirst);
    break;
  }
  const lineWidths = lines.map((line) => font.widthOfTextAtSize(line, size));
  const maxLineWidth = Math.max(0, ...lineWidths);
  const top = firstBaseline + size * 0.9;
  const bottom = firstBaseline - (lines.length - 1) * lineHeight - size * 0.25;
  const rect = {
    x: round2(x),
    y: round2(bottom),
    width: round2(Math.max(12, maxLineWidth || width)),
    height: round2(Math.max(2, top - bottom)),
  };
  return { x, y: firstBaseline, width, size, lines, lineWidths, lineHeight, truncated, rect };
}

function answerPageBounds(meta, answer) {
  const index = answer.page - 1;
  if (index < 0 || index >= meta.pageCount) throw new Error(`Ответ ${answer.id} находится на отсутствующей странице ${answer.page}.`);
  return meta.sizes[index];
}

// ---------------------------------------------------------------------------
// PDF.js on the Host: page pictures and coordinate grids for the AI
// ---------------------------------------------------------------------------

let pdfjsPromise = null;
let canvasFontReady = false;

function getPdfjs() {
  if (!pdfjsPromise) {
    const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
    const entry = pathToFileURL(path.join(pdfjsRoot, 'legacy', 'build', 'pdf.mjs')).href;
    const forward = (value) => value.replace(/\\/g, '/').replace(/\/?$/, '/');
    pdfjsPromise = import(entry).then((lib) => ({
      lib,
      options: {
        standardFontDataUrl: forward(path.join(pdfjsRoot, 'standard_fonts')),
        cMapUrl: forward(path.join(pdfjsRoot, 'cmaps')),
        cMapPacked: true,
        useWorkerFetch: false,
        isEvalSupported: false,
      },
    }));
  }
  return pdfjsPromise;
}

async function openPdfjs(bytes) {
  const { lib, options } = await getPdfjs();
  const task = lib.getDocument({ ...options, data: new Uint8Array(bytes) });
  const pdf = await task.promise;
  return { task, pdf };
}

function ensureCanvasFont() {
  if (canvasFontReady) return;
  canvasFontReady = true;
  try {
    GlobalFonts.registerFromPath(FONT_FILE, 'PDFTeacher');
  } catch {}
}

function safeFileToken(value) {
  const token = String(value).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  return token || 'pdf';
}

function imageDirectoryFor(cwd, target) {
  const token = safeFileToken(path.basename(target.abs, path.extname(target.abs)));
  const digest = sha256Text(target.abs).slice(0, 10);
  return path.join(path.resolve(cwd), IMAGE_DIR_NAME, `${token}-${digest}`);
}

function drawGridLabel(context, text, x, y, maxX, maxY) {
  context.save();
  context.font = '600 14px "PDFTeacher", "Arial", sans-serif';
  const paddingX = 5;
  const paddingY = 3;
  const width = context.measureText(text).width + paddingX * 2;
  const height = 20;
  const left = clampNumber(x, GRID_MARGIN, Math.max(GRID_MARGIN, maxX - width - GRID_MARGIN));
  const top = clampNumber(y, GRID_MARGIN, Math.max(GRID_MARGIN, maxY - height - GRID_MARGIN));
  context.fillStyle = 'rgba(255,255,255,0.86)';
  context.strokeStyle = 'rgba(37,88,163,0.45)';
  context.lineWidth = 1;
  context.beginPath();
  const radius = 4;
  context.moveTo(left + radius, top);
  context.arcTo(left + width, top, left + width, top + height, radius);
  context.arcTo(left + width, top + height, left, top + height, radius);
  context.arcTo(left, top + height, left, top, radius);
  context.arcTo(left, top, left + width, top, radius);
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = '#1e4f91';
  context.textBaseline = 'top';
  context.fillText(text, left + paddingX, top + paddingY);
  context.restore();
}

function drawPdfGrid(context, viewport, pixelWidth, pixelHeight) {
  ensureCanvasFont();
  const [x0, y0, x1, y1] = viewport.viewBox;
  const toDisplay = (x, y) => viewport.convertToViewportPoint(x, y);
  context.save();
  context.lineWidth = 1;
  context.strokeStyle = 'rgba(37,88,163,0.30)';

  const xStart = Math.ceil(x0 / GRID_STEP) * GRID_STEP;
  for (let x = xStart; x <= x1; x += GRID_STEP) {
    const [u0, v0] = toDisplay(x, y0);
    const [u1, v1] = toDisplay(x, y1);
    context.beginPath();
    context.moveTo(u0, v0);
    context.lineTo(u1, v1);
    context.stroke();
  }
  const yStart = Math.ceil(y0 / GRID_STEP) * GRID_STEP;
  for (let y = yStart; y <= y1; y += GRID_STEP) {
    const [u0, v0] = toDisplay(x0, y);
    const [u1, v1] = toDisplay(x1, y);
    context.beginPath();
    context.moveTo(u0, v0);
    context.lineTo(u1, v1);
    context.stroke();
  }

  const xLabels = Math.ceil(x0 / GRID_LABEL_STEP) * GRID_LABEL_STEP;
  for (let x = xLabels; x <= x1; x += GRID_LABEL_STEP) {
    const [u0, v0] = toDisplay(x, y0);
    const [u1, v1] = toDisplay(x, y1);
    const vertical = Math.abs(v1 - v0) >= Math.abs(u1 - u0);
    const labelX = vertical ? u0 - 22 : Math.min(u0, u1) + 4;
    const labelY = vertical ? Math.min(v0, v1) + 4 : (v0 + v1) / 2 + 4;
    drawGridLabel(context, `x=${Math.round(x)}`, labelX, labelY, pixelWidth, pixelHeight);
  }
  const yLabels = Math.ceil(y0 / GRID_LABEL_STEP) * GRID_LABEL_STEP;
  for (let y = yLabels; y <= y1; y += GRID_LABEL_STEP) {
    const [u0, v0] = toDisplay(x0, y);
    const [u1, v1] = toDisplay(x1, y);
    const horizontal = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
    const labelX = horizontal ? Math.min(u0, u1) + 4 : (u0 + u1) / 2 + 4;
    const labelY = horizontal ? v0 - 22 : Math.min(v0, v1) + 4;
    drawGridLabel(context, `y=${Math.round(y)}`, labelX, labelY, pixelWidth, pixelHeight);
  }
  context.restore();
}

async function renderPageImage(pdf, pageNumber, options) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: options.scale });
  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  await page.render({ canvasContext: context, viewport, canvas }).promise;
  if (options.grid) drawPdfGrid(context, viewport, width, height);
  return {
    page: pageNumber,
    width,
    height,
    rotation: ((viewport.rotation % 360) + 360) % 360,
    png: canvas.toBuffer('image/png'),
  };
}

async function pageImageWorkspace(cwd, relativePath, input) {
  const target = await resolvePdfFile(cwd, relativePath);
  const bytes = await fsp.readFile(target.abs);
  let pages = normalizePageList(input.pages);
  if (pages.length === 0 && Number.isInteger(input.page) && input.page > 0) pages = [input.page];
  if (pages.length === 0) throw new Error('Укажите pages (массив номеров страниц) или page.');
  if (pages.length > MAX_PAGE_IMAGES) throw new Error(`За один вызов можно отрендерить не более ${MAX_PAGE_IMAGES} страниц.`);
  pages = [...new Set(pages)].sort((left, right) => left - right);
  const scale = finiteNumber(input.scale)
    ? clampNumber(input.scale, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE)
    : DEFAULT_IMAGE_SCALE;
  const grid = input.grid === true;
  const { task, pdf } = await openPdfjs(bytes);
  try {
    const pageCount = pdf.numPages;
    for (const pageNumber of pages) {
      if (pageNumber < 1 || pageNumber > pageCount) throw new Error(`Страницы ${pageNumber} нет: в PDF ${pageCount} стр.`);
    }
    const directory = imageDirectoryFor(cwd, target);
    await fsp.mkdir(directory, { recursive: true });
    const files = [];
    for (const pageNumber of pages) {
      const rendered = await renderPageImage(pdf, pageNumber, { scale, grid });
      const fileName = `page-${String(pageNumber).padStart(3, '0')}${grid ? '-grid' : ''}.png`;
      const file = path.join(directory, fileName);
      await writeAtomic(file, rendered.png);
      files.push({
        page: pageNumber,
        path: file,
        width: rendered.width,
        height: rendered.height,
        rotation: rendered.rotation,
        grid,
        scale,
      });
    }
    return { target, pageCount, files };
  } finally {
    await task.destroy().catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Teacher marks: geometry, collision-aware layout and drawing
// ---------------------------------------------------------------------------

const MARKER_SIZE = 16;
const MARKER_GAP = 5;
const BLOCK_GAP = 6;
const PAGE_MARGIN = 4;
const TEXT_LINE_FACTOR = 1.24;
const CORRECTION_SIZE = 9.5;
const COMMENT_SIZE = 8.5;
const FREE_REMARK_SIZE = 9.3;

function normalizedRotation(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return ((number % 360) + 360) % 360;
}

function boxesOverlap(a, b, padding = 0) {
  return a.x < b.x + b.width + padding
    && a.x + a.width + padding > b.x
    && a.y < b.y + b.height + padding
    && a.y + a.height + padding > b.y;
}

function boxIsFree(box, obstacles, pageWidth, pageHeight) {
  if (!Number.isFinite(box.x) || !Number.isFinite(box.y)) return false;
  if (box.x < PAGE_MARGIN || box.y < PAGE_MARGIN) return false;
  if (box.x + box.width > pageWidth - PAGE_MARGIN || box.y + box.height > pageHeight - PAGE_MARGIN) return false;
  return !obstacles.some((obstacle) => boxesOverlap(box, obstacle, 1.5));
}

function displayPoint(viewport, x, y) {
  return viewport.convertToViewportPoint(x, y);
}

function pdfPoint(viewport, x, y) {
  return viewport.convertToPdfPoint(x, y);
}

function displayRectFromPdfRect(viewport, rect) {
  const corners = [
    displayPoint(viewport, rect.x, rect.y),
    displayPoint(viewport, rect.x + rect.width, rect.y),
    displayPoint(viewport, rect.x, rect.y + rect.height),
    displayPoint(viewport, rect.x + rect.width, rect.y + rect.height),
  ];
  const xs = corners.map((point) => point[0]);
  const ys = corners.map((point) => point[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function drawDisplayLine(pdfPage, viewport, from, to, color, thickness, lineCap = LineCapStyle.Round) {
  const [x1, y1] = pdfPoint(viewport, from[0], from[1]);
  const [x2, y2] = pdfPoint(viewport, to[0], to[1]);
  pdfPage.drawLine({
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness,
    color,
    lineCap,
  });
}

function makeTextBlock(text, font, size, maxWidth) {
  const lines = wrapTeacherText(text, font, size, Math.max(8, maxWidth));
  const lineHeight = size * TEXT_LINE_FACTOR;
  const lineWidths = lines.map((line) => font.widthOfTextAtSize(line, size));
  return {
    lines,
    lineWidths,
    lineHeight,
    width: Math.max(0, ...lineWidths),
    height: lines.length * lineHeight,
  };
}

function drawTextBlock(pdfPage, viewport, rotation, block, x, y, font, size, color) {
  const baselineOffset = size * 0.8;
  for (let index = 0; index < block.lines.length; index += 1) {
    const line = block.lines[index];
    if (line === '') continue;
    const [px, py] = pdfPoint(viewport, x, y + baselineOffset + index * block.lineHeight);
    pdfPage.drawText(line, {
      x: px,
      y: py,
      size,
      font,
      color,
      rotate: degrees(rotation),
    });
  }
}

function drawMarkerBox(pdfPage, viewport, rotation, font, box, verdict) {
  if (verdict === 'correct') {
    const s = box.width;
    drawDisplayLine(pdfPage, viewport, [box.x + s * 0.14, box.y + s * 0.55], [box.x + s * 0.40, box.y + s * 0.82], COLORS.green, 2.2);
    drawDisplayLine(pdfPage, viewport, [box.x + s * 0.40, box.y + s * 0.82], [box.x + s * 0.90, box.y + s * 0.17], COLORS.green, 2.2);
    return;
  }
  if (verdict === 'wrong') {
    const s = box.width;
    drawDisplayLine(pdfPage, viewport, [box.x + s * 0.17, box.y + s * 0.17], [box.x + s * 0.83, box.y + s * 0.83], COLORS.red, 2.2);
    drawDisplayLine(pdfPage, viewport, [box.x + s * 0.83, box.y + s * 0.17], [box.x + s * 0.17, box.y + s * 0.83], COLORS.red, 2.2);
    return;
  }
  if (verdict === 'partial') {
    const glyph = makeTextBlock('≈', font, 17, box.width);
    drawTextBlock(
      pdfPage,
      viewport,
      rotation,
      glyph,
      box.x + (box.width - glyph.width) / 2,
      box.y + (box.height - glyph.height) / 2,
      font,
      17,
      COLORS.orange,
    );
    return;
  }
  const glyph = makeTextBlock('?', font, 18, box.width);
  drawTextBlock(
    pdfPage,
    viewport,
    rotation,
    glyph,
    box.x + (box.width - glyph.width) / 2,
    box.y + (box.height - glyph.height) / 2,
    font,
    18,
    COLORS.grey,
  );
}

async function renderPageCoverage(pdfjsPage, viewport) {
  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  await pdfjsPage.render({ canvasContext: context, viewport, canvas }).promise;
  const image = context.getImageData(0, 0, width, height).data;

  const border = Math.max(2, Math.round(Math.min(width, height) * 0.015));
  const step = Math.max(1, Math.floor(Math.min(width, height) / 120));
  const buckets = new Map();
  const addSample = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = (y * width + x) * 4;
    const r = image[index];
    const g = image[index + 1];
    const b = image[index + 2];
    const key = `${r >> 4},${g >> 4},${b >> 4}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { count: 0, r: 0, g: 0, b: 0 };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
  };
  for (let x = 0; x < width; x += step) {
    for (let y = 0; y < border; y += 1) addSample(x, y);
    for (let y = Math.max(0, height - border); y < height; y += 1) addSample(x, y);
  }
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < border; x += 1) addSample(x, y);
    for (let x = Math.max(0, width - border); x < width; x += 1) addSample(x, y);
  }
  let dominant = null;
  for (const bucket of buckets.values()) {
    if (!dominant || bucket.count > dominant.count) dominant = bucket;
  }
  if (!dominant || dominant.count === 0) return null;
  const background = [
    dominant.r / dominant.count,
    dominant.g / dominant.count,
    dominant.b / dominant.count,
  ];

  const threshold = 55 * 55;
  const stride = width + 1;
  const sums = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    const rowOffset = (y + 1) * stride;
    const previousOffset = y * stride;
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const dr = image[index] - background[0];
      const dg = image[index + 1] - background[1];
      const db = image[index + 2] - background[2];
      if (dr * dr + dg * dg + db * db > threshold) row += 1;
      sums[rowOffset + x + 1] = sums[previousOffset + x + 1] + row;
    }
  }
  return { width, height, stride, sums };
}

function coverageOfBox(coverage, box) {
  if (!coverage) return 0;
  const x0 = Math.round(clampNumber(Math.floor(box.x), 0, coverage.width));
  const y0 = Math.round(clampNumber(Math.floor(box.y), 0, coverage.height));
  const x1 = Math.round(clampNumber(Math.ceil(box.x + box.width), 0, coverage.width));
  const y1 = Math.round(clampNumber(Math.ceil(box.y + box.height), 0, coverage.height));
  if (x1 <= x0 || y1 <= y0) return 1;
  const stride = coverage.stride;
  const count = coverage.sums[y1 * stride + x1]
    - coverage.sums[y0 * stride + x1]
    - coverage.sums[y1 * stride + x0]
    + coverage.sums[y0 * stride + x0];
  return count / ((x1 - x0) * (y1 - y0));
}

function placeMarkerBox(target, obstacles, pageWidth, pageHeight, coverage) {
  const size = MARKER_SIZE;
  const left = target.x - size - MARKER_GAP;
  const right = target.x + target.width + MARKER_GAP;
  const yPositions = [
    target.y,
    target.y + (target.height - size) / 2,
    target.y + target.height - size,
  ];
  const candidates = [];
  for (const y of yPositions) {
    candidates.push({ x: left, y });
    candidates.push({ x: right, y });
  }
  const xPositions = [target.x, target.x + (target.width - size) / 2, target.x + target.width - size];
  for (const x of xPositions) {
    candidates.push({ x, y: target.y - size - MARKER_GAP });
    candidates.push({ x, y: target.y + target.height + MARKER_GAP });
  }
  for (let step = 1; step <= 12; step += 1) {
    candidates.push({ x: left, y: target.y - step * 7 });
    candidates.push({ x: left, y: target.y + target.height - size + step * 7 });
    candidates.push({ x: right, y: target.y - step * 7 });
    candidates.push({ x: right, y: target.y + target.height - size + step * 7 });
  }
  let best = null;
  for (const candidate of candidates) {
    const box = { x: candidate.x, y: candidate.y, width: size, height: size };
    if (!boxIsFree(box, obstacles, pageWidth, pageHeight)) continue;
    const ink = coverageOfBox(coverage, box);
    if (!best || ink < best.ink) best = { box, ink };
    if (ink === 0) return box;
  }
  if (best) return best.box;
  return {
    x: clampNumber(left, PAGE_MARGIN, Math.max(PAGE_MARGIN, pageWidth - size - PAGE_MARGIN)),
    y: clampNumber(target.y, PAGE_MARGIN, Math.max(PAGE_MARGIN, pageHeight - size - PAGE_MARGIN)),
    width: size,
    height: size,
  };
}

function placeCorrectionBlock(text, target, obstacles, pageWidth, pageHeight, font, size, coverage) {
  if (text.trim() === '') return null;
  let best = null;
  const consider = (x, y, block) => {
    const box = { x, y, width: block.width, height: block.height };
    if (!boxIsFree(box, obstacles, pageWidth, pageHeight)) return false;
    const ink = coverageOfBox(coverage, box);
    if (!best || ink < best.ink) {
      best = { x, y, block, width: block.width, height: block.height, ink };
    }
    return ink === 0;
  };

  for (const offset of [0, 8, 16]) {
    const x = target.x + target.width + BLOCK_GAP + offset;
    const maxWidth = Math.min(200, pageWidth - x - PAGE_MARGIN);
    if (maxWidth < 60) continue;
    const block = makeTextBlock(text, font, size, maxWidth);
    const ys = [
      target.y,
      target.y + (target.height - block.height) / 2,
      target.y + target.height - block.height,
    ];
    for (const y of ys) {
      if (consider(x, y, block)) return best;
    }
  }

  const width = Math.min(220, Math.max(110, target.width), pageWidth - PAGE_MARGIN * 2);
  const block = makeTextBlock(text, font, size, width);
  const baseX = clampNumber(target.x, PAGE_MARGIN, Math.max(PAGE_MARGIN, pageWidth - PAGE_MARGIN - block.width));
  const baseY = target.y - BLOCK_GAP - block.height;
  for (const xOffset of [0, 8, 16, -8]) {
    for (let step = 0; step <= 18; step += 1) {
      const x = baseX + xOffset;
      const y = baseY - step * 8;
      if (consider(x, y, block)) return best;
    }
  }
  if (best) return best;

  const x = clampNumber(target.x + target.width + BLOCK_GAP, PAGE_MARGIN, Math.max(PAGE_MARGIN, pageWidth - PAGE_MARGIN - block.width));
  const y = clampNumber(target.y, PAGE_MARGIN, Math.max(PAGE_MARGIN, pageHeight - PAGE_MARGIN - block.height));
  return { x, y, block, width: block.width, height: block.height };
}

function compactForDrawing(value, limit) {
  const text = String(value || '').trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, Math.max(0, limit - 1)).trimEnd()}…`;
}

function freeRemarkText(mark) {
  const parts = [];
  if (mark.correction) parts.push(mark.correction);
  if (mark.comment) parts.push(mark.comment);
  const text = parts.join('\n') || VERDICT_FALLBACK_TEXT[mark.verdict] || '';
  return compactForDrawing(text, 600);
}

function placeFreeRemark(text, target, preferredSide, obstacles, pageWidth, pageHeight, font, coverage) {
  const maxWidth = clampNumber(pageWidth * 0.22, 80, 170);
  const block = makeTextBlock(text, font, FREE_REMARK_SIZE, maxWidth);
  let best = null;
  const consider = (side, x, y) => {
    const box = { x, y, width: block.width, height: block.height };
    if (!boxIsFree(box, obstacles, pageWidth, pageHeight)) return false;
    const ink = coverageOfBox(coverage, box);
    if (!best || ink < best.ink) {
      best = { side, x, y, block, width: block.width, height: block.height, ink };
    }
    return ink === 0;
  };
  const sides = [preferredSide, preferredSide === 'left' ? 'right' : 'left'];
  const baseY = target.y + (target.height - block.height) / 2;
  const maxSteps = Math.ceil(pageHeight / 8);
  for (const side of sides) {
    const x = side === 'left' ? PAGE_MARGIN : pageWidth - block.width - PAGE_MARGIN;
    for (let step = 0; step <= maxSteps; step += 1) {
      const offsets = step === 0 ? [0] : [-step * 8, step * 8];
      for (const offset of offsets) {
        if (consider(side, x, baseY + offset)) return best;
      }
    }
  }
  if (!best || best.ink > 0) {
    const maxX = pageWidth - block.width - PAGE_MARGIN;
    const maxY = pageHeight - block.height - PAGE_MARGIN;
    if (maxX >= PAGE_MARGIN && maxY >= PAGE_MARGIN) {
      const targetCenterX = target.x + target.width / 2;
      const targetCenterY = target.y + target.height / 2;
      const positions = [];
      for (let x = PAGE_MARGIN; x <= maxX + 0.01; x += 12) {
        for (let y = PAGE_MARGIN; y <= maxY + 0.01; y += 10) {
          positions.push({ x, y });
        }
      }
      positions.sort((left, right) => {
        const leftDistance = Math.hypot(left.x + block.width / 2 - targetCenterX, left.y + block.height / 2 - targetCenterY);
        const rightDistance = Math.hypot(right.x + block.width / 2 - targetCenterX, right.y + block.height / 2 - targetCenterY);
        return leftDistance - rightDistance;
      });
      for (const position of positions) {
        const side = position.x + block.width / 2 < targetCenterX ? 'left' : 'right';
        if (consider(side, position.x, position.y)) return best;
      }
    }
  }
  if (best) return best;
  const x = preferredSide === 'left'
    ? PAGE_MARGIN
    : Math.max(PAGE_MARGIN, pageWidth - block.width - PAGE_MARGIN);
  const y = clampNumber(baseY, PAGE_MARGIN, Math.max(PAGE_MARGIN, pageHeight - PAGE_MARGIN - block.height));
  return { side: preferredSide, x, y, block, width: block.width, height: block.height };
}

function drawLeaderLine(pdfPage, viewport, block, target, color) {
  const blockCenter = [block.x + block.width / 2, block.y + block.height / 2];
  const targetCenter = [target.x + target.width / 2, target.y + target.height / 2];
  const dx = targetCenter[0] - blockCenter[0];
  const dy = targetCenter[1] - blockCenter[1];
  let start;
  let end;
  if (Math.abs(dx) >= Math.abs(dy)) {
    start = [block.x + (dx >= 0 ? block.width : 0), blockCenter[1]];
    end = [target.x + (dx >= 0 ? 0 : target.width), targetCenter[1]];
  } else {
    start = [blockCenter[0], block.y + (dy >= 0 ? block.height : 0)];
    end = [targetCenter[0], target.y + (dy >= 0 ? 0 : target.height)];
  }
  if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 1) return;
  drawDisplayLine(pdfPage, viewport, start, end, color, 0.9);
}

function answerUnderline(pdfPage, fit) {
  for (let index = 0; index < fit.lines.length; index += 1) {
    const lineWidth = fit.lineWidths[index];
    if (!(lineWidth > 0.3)) continue;
    const y = fit.y - index * fit.lineHeight - fit.size * 0.22;
    pdfPage.drawLine({
      start: { x: fit.x, y },
      end: { x: fit.x + lineWidth, y },
      thickness: 1.25,
      color: COLORS.red,
      lineCap: LineCapStyle.Round,
    });
  }
}

function verdictColor(verdict) {
  if (verdict === 'correct') return COLORS.green;
  if (verdict === 'partial') return COLORS.orange;
  if (verdict === 'missing' || verdict === 'unknown') return COLORS.grey;
  return COLORS.red;
}

function partialCorrectionText(mark) {
  const parts = [];
  if (mark.correction) parts.push(mark.correction);
  if (mark.comment) parts.push(compactForDrawing(mark.comment, 220));
  return parts.join('\n');
}

function drawTeacherMarksOnPage(context) {
  const {
    pdfPage,
    viewport,
    rotation,
    font,
    entries,
    answersOnPage,
    showCorrectMarks,
    pageWidth,
    pageHeight,
    coverage,
  } = context;
  const obstacles = answersOnPage.map((entry) => entry.box);
  for (const entry of entries) {
    if (entry.anchorKind === 'free') obstacles.push(entry.targetBox);
  }

  const priority = { wrong: 0, partial: 1, missing: 2, unknown: 3, correct: 4 };
  const ordered = [...entries].sort((left, right) => {
    const leftPriority = left.anchorKind === 'free' ? 5 : priority[left.mark.verdict];
    const rightPriority = right.anchorKind === 'free' ? 5 : priority[right.mark.verdict];
    return leftPriority - rightPriority
      || left.targetBox.y - right.targetBox.y
      || left.mark.id.localeCompare(right.mark.id);
  });

  let drawn = 0;
  let hiddenCorrect = 0;
  for (const entry of ordered) {
    const { mark, anchorKind, targetBox, fit } = entry;
    if (anchorKind === 'answer' && mark.verdict === 'correct' && !showCorrectMarks) {
      hiddenCorrect += 1;
      continue;
    }
    const color = anchorKind === 'free' ? COLORS.red : verdictColor(mark.verdict);

    if (anchorKind === 'free') {
      const side = targetBox.x + targetBox.width / 2 < pageWidth / 2 ? 'left' : 'right';
      const placement = placeFreeRemark(
        freeRemarkText(mark),
        targetBox,
        side,
        obstacles,
        pageWidth,
        pageHeight,
        font,
        coverage,
      );
      const blockBox = { x: placement.x, y: placement.y, width: placement.width, height: placement.height };
      drawLeaderLine(pdfPage, viewport, blockBox, targetBox, color);
      drawTextBlock(
        pdfPage,
        viewport,
        rotation,
        placement.block,
        placement.x,
        placement.y,
        font,
        FREE_REMARK_SIZE,
        color,
      );
      obstacles.push(blockBox);
      drawn += 1;
      continue;
    }

    const markerBox = placeMarkerBox(targetBox, obstacles, pageWidth, pageHeight, coverage);
    drawMarkerBox(pdfPage, viewport, rotation, font, markerBox, mark.verdict);
    obstacles.push(markerBox);

    if (mark.verdict === 'wrong' && fit) answerUnderline(pdfPage, fit);

    let correctionText = '';
    const correctionSize = CORRECTION_SIZE;
    if (mark.verdict === 'wrong') {
      correctionText = mark.correction || '';
    } else if (mark.verdict === 'partial') {
      correctionText = partialCorrectionText(mark);
    }

    if (correctionText.trim() !== '') {
      const placement = placeCorrectionBlock(
        correctionText,
        targetBox,
        obstacles,
        pageWidth,
        pageHeight,
        font,
        correctionSize,
        coverage,
      );
      if (placement) {
        drawTextBlock(
          pdfPage,
          viewport,
          rotation,
          placement.block,
          placement.x,
          placement.y,
          font,
          correctionSize,
          color,
        );
        obstacles.push({ x: placement.x, y: placement.y, width: placement.width, height: placement.height });
      }
    }
    drawn += 1;
  }
  return { drawn, hiddenCorrect };
}

function sameRect(left, right) {
  if (!left || !right) return false;
  return Math.abs(left.x - right.x) < 0.02
    && Math.abs(left.y - right.y) < 0.02
    && Math.abs(left.width - right.width) < 0.02
    && Math.abs(left.height - right.height) < 0.02;
}

async function applyTeacherWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readTeacherState(target.abs);
  const answersResult = await readAnswers(target.abs);
  const answers = answersResult.answers;
  const answersById = new Map(answers.map((answer) => [answer.id, answer]));
  let dirty = syncTeacherStateWithAnswers(state, answers);

  const pendingApplied = answers.filter((answer) => answer.answer !== '' && !answer.applied);
  if (pendingApplied.length > 0) {
    if (dirty) await writeTeacherState(target.abs, state);
    throw new Error(`Сначала нажмите «Вшить в PDF» в PDF-answers-plugin. В PDF пока не вшито ответов: ${pendingApplied.length}.`);
  }
  if (!state.marks.some((mark) => mark.status === 'active')) {
    if (dirty) await writeTeacherState(target.abs, state);
    throw new Error('Нет активных учительских отметок: сначала проверьте ответы.');
  }

  const sourceStamp = await fileStampOf(target.abs);
  const sourceBytes = await fsp.readFile(target.abs);
  const sourceSha256 = sha256(sourceBytes);
  const opened = await openPdfjs(sourceBytes);
  try {
    let pdfDocument;
    try {
      pdfDocument = await PDFDocument.load(sourceBytes, { updateMetadata: false });
    } catch {
      throw new Error('Не удалось открыть PDF для проверки: файл повреждён или защищён паролем.');
    }
    pdfDocument.registerFontkit(fontkit);
    const font = await pdfDocument.embedFont(await readFontBytes(), { subset: true });
    const pages = pdfDocument.getPages();
    const mediaSizes = pages.map((page) => page.getSize());
    const answersByPage = new Map();
    for (const answer of answers) {
      if (!answersByPage.has(answer.page)) answersByPage.set(answer.page, []);
      answersByPage.get(answer.page).push(answer);
    }

    const entries = [];
    const warnings = [];
    for (const mark of state.marks) {
      if (mark.status !== 'active') continue;
      if (mark.anchor.kind === 'answer') {
        const answer = answersById.get(mark.anchor.answerId);
        if (!answer) {
          mark.status = 'stale';
          mark.updatedAt = nowIso();
          dirty = true;
          continue;
        }
        if (mark.answerSnapshot !== answer.answer) {
          mark.status = 'stale';
          mark.updatedAt = nowIso();
          dirty = true;
          continue;
        }
        const index = answer.page - 1;
        if (index < 0 || index >= pages.length) {
          warnings.push(`отметка ${mark.id} пропущена: страницы ${answer.page} нет`);
          continue;
        }
        const size = mediaSizes[index];
        const fit = fitTeacherAnswer(answer, font, size.width, size.height);
        if (mark.page !== answer.page || !sameRect(mark.rect, fit.rect)) {
          mark.page = answer.page;
          mark.rect = fit.rect;
          mark.updatedAt = nowIso();
          dirty = true;
        }
        entries.push({
          mark,
          anchorKind: 'answer',
          answer,
          fit,
          pageNumber: answer.page,
          targetRect: fit.rect,
        });
      } else {
        if (mark.page < 1 || mark.page > pages.length) {
          warnings.push(`замечание ${mark.id} пропущено: страницы ${mark.page} нет`);
          continue;
        }
        entries.push({
          mark,
          anchorKind: 'free',
          answer: null,
          fit: null,
          pageNumber: mark.page,
          targetRect: mark.rect,
        });
      }
    }

    if (entries.length === 0) {
      if (dirty) await writeTeacherState(target.abs, state);
      throw new Error('Нет активных учительских отметок, которые можно нанести на PDF.');
    }

    const entriesByPage = new Map();
    for (const entry of entries) {
      if (!entriesByPage.has(entry.pageNumber)) entriesByPage.set(entry.pageNumber, []);
      entriesByPage.get(entry.pageNumber).push(entry);
    }

    let drawnCount = 0;
    let hiddenCorrect = 0;
    for (const [pageNumber, pageEntries] of entriesByPage) {
      const pdfjsPage = await opened.pdf.getPage(pageNumber);
      const viewport = pdfjsPage.getViewport({ scale: 1 });
      const pageWidth = viewport.width;
      const pageHeight = viewport.height;
      const rotation = normalizedRotation(viewport.rotation);
      const pageMediaSize = mediaSizes[pageNumber - 1];
      const answersOnPage = (answersByPage.get(pageNumber) || []).map((answer) => {
        const fit = fitTeacherAnswer(answer, font, pageMediaSize.width, pageMediaSize.height);
        return { answer, fit, box: displayRectFromPdfRect(viewport, fit.rect) };
      });
      const geometryById = new Map(answersOnPage.map((entry) => [entry.answer.id, entry]));
      for (const entry of pageEntries) {
        if (entry.anchorKind === 'answer') {
          const geometry = geometryById.get(entry.answer.id);
          entry.targetBox = geometry ? geometry.box : displayRectFromPdfRect(viewport, entry.targetRect);
        } else {
          entry.targetBox = displayRectFromPdfRect(viewport, entry.targetRect);
        }
      }
      let coverage = null;
      try {
        coverage = await renderPageCoverage(pdfjsPage, viewport);
      } catch (error) {
        warnings.push(`страница ${pageNumber}: не удалось проверить свободные места (${messageOf(error)})`);
      }
      const result = drawTeacherMarksOnPage({
        pdfPage: pages[pageNumber - 1],
        viewport,
        rotation,
        font,
        entries: pageEntries,
        answersOnPage,
        showCorrectMarks: state.settings.showCorrectMarks,
        pageWidth,
        pageHeight,
        coverage,
      });
      drawnCount += result.drawn;
      hiddenCorrect += result.hiddenCorrect;
    }

    const freshSource = await fsp.readFile(target.abs);
    if (sha256(freshSource) !== sourceSha256) {
      throw new Error('Оригинальный PDF изменился во время сборки проверенного PDF. Повторите сборку.');
    }

    const checkedPath = checkedPathFor(target.abs);
    const outputBytes = await pdfDocument.save({ useObjectStreams: true, updateFieldAppearances: false });
    await writeAtomic(checkedPath, outputBytes);

    const staleSkipped = state.marks.filter((mark) => mark.status === 'stale').length;
    const resolvedSkipped = state.marks.filter((mark) => mark.status === 'resolved').length;
    const messageParts = [
      `Проверенный PDF собран: ${path.basename(checkedPath)}.`,
      `Учительских отметок нанесено: ${drawnCount}.`,
    ];
    if (hiddenCorrect > 0) messageParts.push(`Скрыто правильных галочек: ${hiddenCorrect}.`);
    if (staleSkipped > 0) messageParts.push(`Устаревших отметок пропущено: ${staleSkipped}.`);
    if (resolvedSkipped > 0) messageParts.push(`Снятых отметок пропущено: ${resolvedSkipped}.`);
    if (warnings.length > 0) messageParts.push(`Предупреждения: ${warnings.join('; ')}.`);
    const message = messageParts.join(' ');

    state.lastApply = {
      at: nowIso(),
      checkedPath,
      sourceFileStamp: sourceStamp,
      sourceSha256,
      signature: teacherSignature(state),
      marksRendered: drawnCount,
      staleSkipped,
      hiddenCorrect,
    };
    await writeTeacherState(target.abs, state);

    return {
      target,
      state,
      answers,
      checkedPath,
      message,
      drawnCount,
      hiddenCorrect,
      staleSkipped,
      resolvedSkipped,
      warnings,
    };
  } finally {
    await opened.task.destroy().catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Workspace operations shared by the tool and the Web pane
// ---------------------------------------------------------------------------

function statsMessage(stats) {
  const parts = [
    `Ответов: ${stats.answers}.`,
    `Проверено: ${stats.checked}.`,
    `Ошибок: ${stats.errors}.`,
    `Частичных: ${stats.partial}.`,
    `Не проверено: ${stats.unchecked}.`,
  ];
  if (stats.freeActive > 0) parts.push(`Свободных замечаний: ${stats.freeActive}.`);
  if (stats.staleMarks > 0) parts.push(`Устаревших: ${stats.staleMarks}.`);
  return parts.join(' ');
}

async function readCheckedInfo(target, state) {
  const checkedPath = checkedPathFor(target.abs);
  const reportPath = reportPathFor(target.abs);
  const [checkedExists, reportExists, sourceStamp] = await Promise.all([
    fileExists(checkedPath),
    fileExists(reportPath),
    fileStampOf(target.abs),
  ]);
  const signature = teacherSignature(state);
  const last = state.lastApply;
  const checkedOutdated = checkedExists && (
    !last
    || last.signature !== signature
    || last.sourceFileStamp !== sourceStamp
    || (last.checkedPath && path.resolve(last.checkedPath) !== path.resolve(checkedPath))
  );
  return { checkedPath, checkedExists, checkedOutdated, reportPath, reportExists };
}

async function listTeacherWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const meta = await readPdfMetadata(target);
  const state = await readTeacherState(target.abs);
  const answersResult = await readAnswers(target.abs);
  const answers = answersResult.answers;
  const dirty = syncTeacherStateWithAnswers(state, answers);
  if (dirty) await writeTeacherState(target.abs, state);
  const info = await readCheckedInfo(target, state);
  const stats = computeStats(state, answers);
  return {
    target,
    meta,
    state,
    answers,
    answersExists: answersResult.exists,
    stats,
    info,
    message: statsMessage(stats),
  };
}

function publicAnswersForTool(answers, state) {
  return publicAnswers(answers, state);
}

function normalizeMarkRawList(input) {
  if (Array.isArray(input.marks)) {
    if (input.marks.length === 0) throw new Error('marks: передайте хотя бы одну учительскую отметку.');
    return input.marks;
  }
  return [{
    markerId: input.markerId,
    page: input.page,
    rect: input.rect,
    verdict: input.verdict,
    correction: input.correction,
    comment: input.comment,
    severity: input.severity,
    status: input.status,
  }];
}

function normalizedInputStatus(value, fallback = 'active') {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' || !INPUT_STATUSES.includes(value)) {
    throw new Error('status: допустимы только active или resolved; stale выставляется автоматически.');
  }
  return value;
}

function normalizedInputSeverity(value, verdict) {
  if (value === undefined || value === null || value === '') return defaultSeverity(verdict);
  if (typeof value !== 'string' || !SEVERITIES.includes(value)) {
    throw new Error('severity: допустимы error, warning, info или success.');
  }
  return value;
}

async function markTeacherWorkspace(cwd, relativePath, input) {
  const target = await resolvePdfFile(cwd, relativePath);
  const meta = await readPdfMetadata(target);
  const state = await readTeacherState(target.abs);
  const answersResult = await readAnswers(target.abs);
  const answers = answersResult.answers;
  const answersById = new Map(answers.map((answer) => [answer.id, answer]));
  let dirty = syncTeacherStateWithAnswers(state, answers);
  const rawMarks = normalizeMarkRawList(input);
  if (rawMarks.length > MAX_MARKS) throw new Error(`Слишком много отметок за один вызов: не более ${MAX_MARKS}.`);
  const font = await getFontMetrics();
  const changed = [];
  const warnings = [];

  for (const rawInput of rawMarks) {
    if (!rawInput || typeof rawInput !== 'object') throw new Error('Некорректные данные учительской отметки.');
    const verdict = typeof rawInput.verdict === 'string' && VERDICTS.includes(rawInput.verdict) ? rawInput.verdict : null;
    if (!verdict) throw new Error('verdict: укажите correct, wrong, partial, missing или unknown.');
    const status = normalizedInputStatus(rawInput.status);
    const severity = normalizedInputSeverity(rawInput.severity, verdict);
    const correction = normalizeText(rawInput.correction, MAX_CORRECTION);
    const comment = normalizeText(rawInput.comment, MAX_COMMENT);
    const markerId = typeof rawInput.markerId === 'string' ? rawInput.markerId.trim() : '';
    const now = nowIso();

    if (markerId !== '') {
      const answer = answersById.get(markerId);
      if (!answer) throw new Error(`Ответ ${markerId} не найден в .answers.json.`);
      const size = answerPageBounds(meta, answer);
      const fit = fitTeacherAnswer(answer, font, size.width, size.height);
      const existing = state.marks.find((mark) => mark.anchor.kind === 'answer' && mark.anchor.answerId === markerId);
      if (existing) {
        existing.page = answer.page;
        existing.rect = fit.rect;
        existing.verdict = verdict;
        existing.answerSnapshot = answer.answer;
        existing.correction = correction;
        existing.comment = comment;
        existing.severity = severity;
        existing.status = status;
        existing.updatedAt = now;
        changed.push(existing);
      } else {
        if (state.marks.length >= MAX_MARKS) throw new Error(`Достигнут предел: ${MAX_MARKS} учительских отметок на файл.`);
        const created = {
          id: randomUUID(),
          page: answer.page,
          anchor: { kind: 'answer', answerId: markerId },
          rect: fit.rect,
          verdict,
          answerSnapshot: answer.answer,
          correction,
          comment,
          severity,
          status,
          createdAt: now,
          updatedAt: now,
        };
        state.marks.push(created);
        changed.push(created);
      }
      if (verdict === 'wrong' && correction === '') {
        warnings.push(`Отметка для ответа ${markerId} имеет вердикт wrong без correction.`);
      }
      continue;
    }

    const page = rawInput.page;
    if (!Number.isInteger(page) || page < 1 || page > meta.pageCount) {
      throw new Error(`page: укажите номер страницы от 1 до ${meta.pageCount}.`);
    }
    const rect = normalizeRect(rawInput.rect);
    if (!rect) throw new Error('Для свободной отметки нужен rect { x, y, width, height } в координатах PDF.');
    if (state.marks.length >= MAX_MARKS) throw new Error(`Достигнут предел: ${MAX_MARKS} учительских отметок на файл.`);
    const created = {
      id: randomUUID(),
      page,
      anchor: { kind: 'free' },
      rect,
      verdict,
      answerSnapshot: null,
      correction,
      comment,
      severity,
      status,
      createdAt: now,
      updatedAt: now,
    };
    state.marks.push(created);
    changed.push(created);
    if ((correction === '' && comment === '') || (verdict === 'wrong' && correction === '')) {
      warnings.push(`Свободная отметка ${created.id} не содержит текста замечания${verdict === 'wrong' ? ' или correction' : ''}.`);
    }
  }

  await writeTeacherState(target.abs, state);
  const dirtyState = dirty;
  const stats = computeStats(state, answers);
  return {
    target,
    state,
    answers,
    changed,
    warnings,
    stats,
    dirtyState,
    message: `Сохранено учительских отметок: ${changed.length}. ${statsMessage(stats)}`,
  };
}

async function clearTeacherWorkspace(cwd, relativePath, input) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readTeacherState(target.abs);
  const ids = new Set();
  if (typeof input.id === 'string' && input.id.trim() !== '') ids.add(input.id.trim());
  if (Array.isArray(input.ids)) {
    for (const value of input.ids) {
      if (typeof value === 'string' && value.trim() !== '') ids.add(value.trim());
    }
  }
  const pages = new Set(normalizePageList(input.pages));
  const all = input.all === true;
  if (!all && ids.size === 0 && pages.size === 0) {
    throw new Error('Укажите ids, pages или all: true для очистки проверки.');
  }
  const before = state.marks.length;
  state.marks = state.marks.filter((mark) => {
    if (all) return false;
    if (ids.has(mark.id)) return false;
    if (pages.has(mark.page)) return false;
    return true;
  });
  const removed = before - state.marks.length;
  if (removed > 0) await writeTeacherState(target.abs, state);
  return {
    target,
    state,
    removed,
    message: removed > 0
      ? `Удалено учительских отметок: ${removed}.`
      : 'Учительские отметки не найдены: очищать нечего.',
  };
}

async function setSettingsTeacherWorkspace(cwd, relativePath, input) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readTeacherState(target.abs);
  if (input && Object.prototype.hasOwnProperty.call(input, 'showCorrectMarks')) {
    if (typeof input.showCorrectMarks !== 'boolean') throw new Error('showCorrectMarks: ожидается true или false.');
    state.settings.showCorrectMarks = input.showCorrectMarks;
  }
  await writeTeacherState(target.abs, state);
  return {
    target,
    state,
    settings: state.settings,
    message: state.settings.showCorrectMarks
      ? 'Зелёные галочки включены.'
      : 'Зелёные галочки отключены.',
  };
}

function verdictLabel(verdict) {
  return VERDICT_LABELS[verdict] || verdict;
}

function statusLabel(status) {
  if (status === 'active') return 'активно';
  if (status === 'stale') return 'устарело';
  if (status === 'resolved') return 'снято';
  return status;
}

function markdownForTeacherReport(target, state, answers, stats, info, answersExists) {
  const lines = [];
  lines.push('# Проверка PDF');
  lines.push('');
  lines.push(`**PDF:** \`${target.abs}\``);
  lines.push('');
  lines.push(`**Итоги:** ответов — ${stats.answers}, проверено — ${stats.checked}, ошибок — ${stats.errors}, частичных — ${stats.partial}, не проверено — ${stats.unchecked}.`);
  if (stats.freeActive > 0) lines.push(`**Свободных замечаний:** ${stats.freeActive}.`);
  lines.push(`**Сформировано:** ${nowIso()}`);
  lines.push(`**Проверенный PDF:** \`${info.checkedPath}\`${info.checkedExists ? (info.checkedOutdated ? ' (устарел, пересоберите)' : ' (актуален)') : ' (ещё не собран)'}`);
  if (!answersExists) lines.push('**Внимание:** файл `.answers.json` не найден; проверять нечего или он был перемещён.');
  lines.push('');

  const activeMarks = sortTeacherMarks(state.marks.filter((mark) => mark.status === 'active'));
  const errorMarks = activeMarks.filter((mark) => ['wrong', 'missing', 'partial', 'unknown'].includes(mark.verdict));
  const correctCount = activeMarks.filter((mark) => mark.verdict === 'correct').length;

  lines.push('## Ошибки и замечания');
  lines.push('');
  if (errorMarks.length === 0) {
    lines.push('Активных ошибок и замечаний нет.');
    lines.push('');
  } else {
    const byPage = new Map();
    for (const mark of errorMarks) {
      if (!byPage.has(mark.page)) byPage.set(mark.page, []);
      byPage.get(mark.page).push(mark);
    }
    for (const [page, marks] of [...byPage.entries()].sort((left, right) => left[0] - right[0])) {
      lines.push(`### Страница ${page}`);
      lines.push('');
      for (const mark of marks) {
        const answer = mark.anchor.kind === 'answer' ? answers.find((entry) => entry.id === mark.anchor.answerId) : null;
        lines.push(`- **${verdictLabel(mark.verdict)}**${mark.anchor.kind === 'free' ? ' (свободное замечание)' : ''}`);
        if (answer) lines.push(`  - **Ответ:** ${answer.answer === '' ? '_(пусто)_' : answer.answer.replace(/\n/g, ' ')}`);
        if (answer && !answer.applied && answer.answer !== '') lines.push('  - **В PDF не вшит:** да');
        if (mark.correction !== '') lines.push(`  - **Исправление:** ${mark.correction.replace(/\n/g, ' ')}`);
        if (mark.comment !== '') lines.push(`  - **Пояснение:** ${mark.comment.replace(/\n/g, ' ')}`);
        lines.push('  - **Статус:** активно');
      }
      lines.push('');
    }
  }

  const inactive = sortTeacherMarks(state.marks.filter((mark) => mark.status === 'stale' || mark.status === 'resolved'));
  if (inactive.length > 0) {
    lines.push('## Устаревшие и снятые отметки');
    lines.push('');
    for (const mark of inactive) {
      const answer = mark.anchor.kind === 'answer' ? answers.find((entry) => entry.id === mark.anchor.answerId) : null;
      lines.push(`- **Страница ${mark.page}**, ${verdictLabel(mark.verdict)}, статус: ${statusLabel(mark.status)}`);
      if (answer) {
        lines.push(`  - **Было проверено:** ${mark.answerSnapshot === null ? '—' : (mark.answerSnapshot || '_(пусто)_')}`);
        lines.push(`  - **Сейчас в ответе:** ${answer.answer || '_(пусто)_'}`);
      }
      if (mark.correction !== '') lines.push(`  - **Исправление тогда:** ${mark.correction.replace(/\n/g, ' ')}`);
      if (mark.comment !== '') lines.push(`  - **Пояснение тогда:** ${mark.comment.replace(/\n/g, ' ')}`);
    }
    lines.push('');
  }

  lines.push('## Правильные ответы');
  lines.push('');
  lines.push(`Активных правильных отметок: ${correctCount}.`);
  lines.push('');
  if (correctCount > 0) {
    const correctByPage = new Map();
    for (const mark of activeMarks.filter((entry) => entry.verdict === 'correct')) {
      if (!correctByPage.has(mark.page)) correctByPage.set(mark.page, 0);
      correctByPage.set(mark.page, correctByPage.get(mark.page) + 1);
    }
    for (const [page, count] of [...correctByPage.entries()].sort((left, right) => left[0] - right[0])) {
      lines.push(`- Страница ${page}: ${count}`);
    }
    lines.push('');
  }
  if (stats.unknown > 0) lines.push(`Не удалось проверить активных ответов: ${stats.unknown}.`);
  lines.push('');
  return `${lines.join('\n')}`;
}

async function reportTeacherWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const meta = await readPdfMetadata(target);
  const state = await readTeacherState(target.abs);
  const answersResult = await readAnswers(target.abs);
  const answers = answersResult.answers;
  const dirty = syncTeacherStateWithAnswers(state, answers);
  if (dirty) await writeTeacherState(target.abs, state);
  const info = await readCheckedInfo(target, state);
  const stats = computeStats(state, answers);
  const markdown = markdownForTeacherReport(target, state, answers, stats, info, answersResult.exists);
  await writeAtomic(info.reportPath, `${markdown}\n`);
  return {
    target,
    state,
    meta,
    answers,
    stats,
    info,
    markdown,
    message: `Отчёт сохранён: ${info.reportPath}`,
  };
}

async function teacherStateWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const meta = await readPdfMetadata(target);
  const state = await readTeacherState(target.abs);
  const answersResult = await readAnswers(target.abs);
  const answers = answersResult.answers;
  const dirty = syncTeacherStateWithAnswers(state, answers);
  if (dirty) await writeTeacherState(target.abs, state);
  const info = await readCheckedInfo(target, state);
  const stats = computeStats(state, answers);
  return {
    target,
    meta,
    state,
    answers,
    answersExists: answersResult.exists,
    stats,
    info,
    message: statsMessage(stats),
  };
}

// ---------------------------------------------------------------------------
// Agent tool: pdf_teacher
// ---------------------------------------------------------------------------

const MARK_INPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict'],
  properties: {
    markerId: {
      type: 'string',
      description: 'Answer id from .answers.json. Use it alone when checking an answer; do not combine it with page/rect.',
    },
    page: {
      type: 'integer',
      minimum: 1,
      description: 'For a free remark: 1-based target page. Use together with rect.',
    },
    rect: {
      type: 'object',
      additionalProperties: false,
      required: ['x', 'y', 'width', 'height'],
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
      },
      description: 'For a free remark: target rectangle in PDF points (origin bottom-left). The remark text is placed in the nearest page margin with a leader line.',
    },
    verdict: {
      type: 'string',
      enum: VERDICTS,
      description: 'correct, wrong, partial, missing, or unknown.',
    },
    correction: {
      type: 'string',
      description: 'The exact text that should be there instead; required by convention for wrong and useful for partial/free remarks.',
    },
    comment: {
      type: 'string',
      description: 'Short explanation in the language of the student; full explanations for wrong answers are also shown in the list and report.',
    },
    severity: {
      type: 'string',
      enum: SEVERITIES,
      description: 'Optional tone of the mark; derived from verdict when omitted.',
    },
    status: {
      type: 'string',
      enum: INPUT_STATUSES,
      description: 'active (default) or resolved. stale is set automatically when the answer text changes.',
    },
  },
};

const TOOL_DESCRIPTION = [
  'Teacher review layer for PDF workbooks filled with pdf-answers-plugin. Verdicts are stored in <pdf>.teacher.json; the original PDF and its .answers.json are never modified. `apply` writes <name>.checked.pdf next to the PDF from the current PDF and active teacher marks.',
  '`list` returns the PDF path, page count, answers from .answers.json (id, page, PDF coordinates, text, applied, current teacher verdict), teacher marks, stats, and generated-file paths. `page_image` renders requested pages (up to 8) to PNG files in the workspace; use grid:true to overlay PDF-point coordinate axes. `mark` accepts one verdict or a `marks` array; answer verdicts require markerId, free remarks require page and rect {x,y,width,height} in PDF points (origin bottom-left). One teacher mark is kept per answer; marking an answer again updates it. `clear` removes marks by id(s)/pages or all:true. `apply` builds the checked PDF and skips stale/resolved marks. `report` writes <name>.teacher-report.md and returns Markdown.',
  'Verdicts: correct, wrong, partial, missing, unknown. Stored statuses: active, resolved, stale; stale is set automatically when the answer text changed after checking and is not baked until re-checked. Correct verdicts draw green checkmarks unless settings.showCorrectMarks is false; wrong draws a red cross, an underline and correction; partial draws ≈ plus correction and a short comment; missing/unknown draw a grey ?. Free remarks are written in the nearest free page space (preferring margins) with a leader line. Use correction for what should be written and comment for the explanation. For wrong always supply correction and comment.',
  '`apply` refuses while any non-empty answer in .answers.json has applied:false: first press «Вшить в PDF» in pdf-answers-plugin. It never bakes student answers itself.',
  'Recommended workflow (follow this): Сначала вызови `pdf_teacher list`, затем при необходимости `page_image`. Сравнивай ответы с текстом задания, учебником и аудио. Не выдумывай правильный ответ: если данных недостаточно, ставь `unknown`. Для каждого ответа вызывай `mark` с `markerId`. Вердикт `wrong` сопровождай `correction` — что именно должно быть написано, — и `comment` — краткое объяснение на языке пользователя. После проверки вызови `apply` и покажи путь к проверенному PDF.',
].join(' ');

function createTool(hostCtx) {
  return {
    name: 'pdf_teacher',
    description: TOOL_DESCRIPTION,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['action', 'path'],
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'page_image', 'mark', 'clear', 'apply', 'report'],
          description: 'list: read answers/verdicts; page_image: render pages to PNG; mark: save one verdict or a batch; clear: delete teacher marks; apply: build the checked PDF; report: write Markdown report.',
        },
        path: {
          type: 'string',
          description: 'PDF path: relative to the workspace or an absolute local path (for example "C:\\\\Users\\\\me\\\\Desktop\\\\workbook.pdf").',
        },
        pages: {
          type: 'array',
          items: { type: 'integer', minimum: 1 },
          description: 'page_image: pages to render (1–8). clear: pages whose marks should be removed.',
        },
        page: {
          type: 'integer',
          minimum: 1,
          description: 'page_image: a single page instead of pages. mark: target page for a free remark.',
        },
        grid: {
          type: 'boolean',
          description: 'page_image: overlay a coordinate grid labeled in PDF points.',
        },
        scale: {
          type: 'number',
          minimum: 0.5,
          maximum: 3,
          description: 'page_image: pixels per PDF point (default 1.5).',
        },
        markerId: {
          type: 'string',
          description: 'mark: answer id from .answers.json. Required for checking an answer.',
        },
        rect: {
          type: 'object',
          additionalProperties: false,
          required: ['x', 'y', 'width', 'height'],
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number' },
            height: { type: 'number' },
          },
          description: 'mark: target rectangle in PDF points (origin bottom-left) for a free remark; requires page.',
        },
        verdict: {
          type: 'string',
          enum: VERDICTS,
          description: 'mark: final verdict for the answer or free remark.',
        },
        correction: {
          type: 'string',
          description: 'mark: exact text that should be written instead; full correction is placed on the checked PDF.',
        },
        comment: {
          type: 'string',
          description: 'mark: short explanation in the language of the student; full explanation is included in list/report.',
        },
        severity: {
          type: 'string',
          enum: SEVERITIES,
          description: 'mark: optional tone override; otherwise derived from verdict.',
        },
        status: {
          type: 'string',
          enum: INPUT_STATUSES,
          description: 'mark: active (default) or resolved. stale is automatic when the answer changes.',
        },
        marks: {
          type: 'array',
          items: MARK_INPUT_SCHEMA,
          description: 'mark: batch of verdicts. Each item needs verdict and either markerId or page+rect. Use this instead of top-level mark fields.',
        },
        ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'clear: teacher mark ids to remove.',
        },
        id: {
          type: 'string',
          description: 'clear: one teacher mark id to remove.',
        },
        all: {
          type: 'boolean',
          description: 'clear: remove every teacher mark (teacher.json marks only; generated PDFs and reports remain until overwritten).',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: true,
        required: ['ok', 'message'],
        properties: {
          ok: { type: 'boolean' },
          message: { type: 'string' },
        },
      },
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }];
      },
    },
    presentCall(args) {
      const action = args && typeof args === 'object' && typeof args.action === 'string' ? args.action : 'pdf_teacher';
      return { card: 'generic', title: `PDF-проверка: ${action}`, kind: 'other', rawInput: args };
    },
    async execute(args, exec) {
      const input = args && typeof args === 'object' ? args : {};
      const action = typeof input.action === 'string' ? input.action : '';
      const cwd = await toolCwd(hostCtx, exec);

      if (action === 'list') {
        const result = await listTeacherWorkspace(cwd, input.path);
        return {
          ok: true,
          message: result.message,
          path: result.target.abs,
          pageCount: result.meta.pageCount,
          answersExists: result.answersExists,
          answers: publicAnswersForTool(result.answers, result.state),
          marks: sortTeacherMarks(result.state.marks).map(publicTeacherMark),
          stats: result.stats,
          settings: result.state.settings,
          checkedPath: result.info.checkedPath,
          checkedExists: result.info.checkedExists,
          checkedOutdated: result.info.checkedOutdated,
          reportPath: result.info.reportPath,
          reportExists: result.info.reportExists,
        };
      }
      if (action === 'page_image') {
        const result = await pageImageWorkspace(cwd, input.path, input);
        return {
          ok: true,
          message: `Страницы отрендерены в PNG: ${result.files.length}.`,
          path: result.target.abs,
          pageCount: result.pageCount,
          files: result.files,
        };
      }
      if (action === 'mark') {
        const result = await markTeacherWorkspace(cwd, input.path, input);
        return {
          ok: true,
          message: result.message,
          path: result.target.abs,
          marks: sortTeacherMarks(result.changed).map(publicTeacherMark),
          stats: result.stats,
          warnings: result.warnings,
        };
      }
      if (action === 'clear') {
        const result = await clearTeacherWorkspace(cwd, input.path, input);
        return {
          ok: true,
          message: result.message,
          path: result.target.abs,
          removed: result.removed,
        };
      }
      if (action === 'apply') {
        const result = await applyTeacherWorkspace(cwd, input.path);
        return {
          ok: true,
          message: result.message,
          path: result.target.abs,
          checkedPath: result.checkedPath,
          marksRendered: result.drawnCount,
          hiddenCorrect: result.hiddenCorrect,
          staleSkipped: result.staleSkipped,
          resolvedSkipped: result.resolvedSkipped,
          warnings: result.warnings,
          stats: computeStats(result.state, result.answers),
        };
      }
      if (action === 'report') {
        const result = await reportTeacherWorkspace(cwd, input.path);
        return {
          ok: true,
          message: result.message,
          path: result.target.abs,
          reportPath: result.info.reportPath,
          markdown: result.markdown,
          stats: result.stats,
        };
      }
      throw new Error('Неизвестное действие pdf_teacher. Используйте list, page_image, mark, clear, apply или report.');
    },
  };
}

// ---------------------------------------------------------------------------
// Browser routes for the right-sidebar review panel
// ---------------------------------------------------------------------------

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', String(Buffer.byteLength(body)));
  res.end(body);
}

function sendMethodNotAllowed(res, allowed) {
  const body = JSON.stringify({ ok: false, error: `Метод не поддерживается. Разрешены: ${allowed}.` });
  res.statusCode = 405;
  res.setHeader('Allow', allowed);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Слишком большой запрос.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text === '' ? {} : JSON.parse(text));
      } catch {
        reject(new Error('Некорректный JSON в запросе.'));
      }
    });
    req.on('error', reject);
  });
}

function registerRoutes(hostCtx, webCtx) {
  const reject = (req, res) => {
    const rejection = webCtx.connection.requestRejection(req);
    if (rejection === undefined) return false;
    res.statusCode = rejection;
    res.end();
    return true;
  };

  const guard = (handler) => async (req, res) => {
    if (reject(req, res)) return;
    try {
      const result = await handler(req, res);
      if (result !== undefined && !res.writableEnded) sendJson(res, 200, result);
    } catch (error) {
      if (!res.headersSent) sendJson(res, 400, { ok: false, error: messageOf(error) });
      else if (!res.writableEnded) res.end();
    }
  };

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/state`,
    handler: guard(async (req, res) => {
      if (req.method !== 'GET') return sendMethodNotAllowed(res, 'GET');
      const url = new URL(req.url ?? '/', 'http://pdf-teacher.invalid');
      const cwd = sessionCwd(hostCtx, url.searchParams.get('sessionId') ?? '');
      const result = await teacherStateWorkspace(cwd, url.searchParams.get('path') ?? '');
      return {
        ok: true,
        message: result.message,
        path: result.target.abs,
        pageCount: result.meta.pageCount,
        answersExists: result.answersExists,
        answers: result.answers.map((answer) => ({
          id: answer.id,
          page: answer.page,
          x: answer.x,
          y: answer.y,
          width: answer.width,
          fontSize: answer.fontSize,
          answer: answer.answer,
          applied: answer.applied,
        })),
        marks: sortTeacherMarks(result.state.marks).map(publicTeacherMark),
        stats: result.stats,
        settings: result.state.settings,
        checkedPath: result.info.checkedPath,
        checkedExists: result.info.checkedExists,
        checkedOutdated: result.info.checkedOutdated,
        reportPath: result.info.reportPath,
        reportExists: result.info.reportExists,
      };
    }),
  }), 'pdf-teacher: GET state');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/apply`,
    handler: guard(async (req, res) => {
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      const result = await applyTeacherWorkspace(cwd, body.path);
      return {
        ok: true,
        message: result.message,
        checkedPath: result.checkedPath,
        marksRendered: result.drawnCount,
        hiddenCorrect: result.hiddenCorrect,
        staleSkipped: result.staleSkipped,
        resolvedSkipped: result.resolvedSkipped,
        warnings: result.warnings,
        stats: computeStats(result.state, result.answers),
      };
    }),
  }), 'pdf-teacher: POST apply');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/clear`,
    handler: guard(async (req, res) => {
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      const result = await clearTeacherWorkspace(cwd, body.path, body);
      return {
        ok: true,
        message: result.message,
        removed: result.removed,
      };
    }),
  }), 'pdf-teacher: POST clear');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/settings`,
    handler: guard(async (req, res) => {
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      const result = await setSettingsTeacherWorkspace(cwd, body.path, {
        showCorrectMarks: body.showCorrectMarks,
      });
      return {
        ok: true,
        message: result.message,
        settings: result.settings,
      };
    }),
  }), 'pdf-teacher: POST settings');
}

