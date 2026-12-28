/**
 * PDF Answers — Host half.
 *
 * Owns the durable answer-marker state of a PDF workbook (a sidecar
 * `<name>.pdf.answers.json` next to the file), bakes the saved answers into the
 * PDF with pdf-lib, serves the browser PDF.js build and embedded RichMedia
 * audio for the Client half, and exposes the same operations to the agent as
 * the `pdf_answers` tool.
 *
 * Paths may be workspace-relative or absolute: a PDF the user picked anywhere
 * on the computer is edited where it lives. Relative paths resolve against the
 * Agent's current working directory.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, promises as fsp } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PDFDocument,
  PDFName,
  PDFArray,
  PDFDict,
  PDFRawStream,
  LineCapStyle,
  decodePDFRawStream,
  rgb,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const require = createRequire(import.meta.url);
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_FILE = path.join(PLUGIN_DIR, 'assets', 'fonts', 'DejaVuSans.ttf');
const STATE_SUFFIX = '.answers.json';
const BASE_SUFFIX = '.pawwork-base';
const API_PREFIX = '/pdf-answers';
const PDFJS_PREFIX = '/pdf-answers/assets/pdfjs';

const AUDIO_MIME = new Map([
  ['mp3', 'audio/mpeg'],
  ['m4a', 'audio/mp4'],
  ['aac', 'audio/aac'],
  ['wav', 'audio/wav'],
  ['wave', 'audio/wav'],
  ['ogg', 'audio/ogg'],
  ['oga', 'audio/ogg'],
  ['opus', 'audio/opus'],
  ['flac', 'audio/flac'],
  ['weba', 'audio/webm'],
]);

let audioCache = null;

const STATE_VERSION = 1;
const MAX_MARKS = 500;
const MAX_STROKES = 1000;
const MAX_STROKE_POINTS = 8000;
const MAX_TOTAL_INK_POINTS = 250000;
const DEFAULT_STROKE_COLOR = '#0d4099';
const MAX_NOTE = 2000;
const MAX_ANSWER = 4000;
const MAX_CONTEXT = 1200;
const MAX_BODY_BYTES = 1024 * 1024;
const ANSWER_COLOR = rgb(0.05, 0.25, 0.6);

let cachedFontBytes;
let cachedPdfjsRoot;

/** Tool, Agent/workspace lookups, and the Web carrier that serves the right-sidebar panel. */
export const inject = ['tools', 'agents', 'workingDirectory', 'webServer', 'connection'];

/**
 * @param ctx - registrant context carrying the tool registry and Web carrier.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.tools.register(createTool(ctx)), 'pdf-answers: pdf_answers tool');
  registerRoutes(ctx, ctx);
}

function messageOf(error) {
  return error instanceof Error && error.message ? error.message : String(error);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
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

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

function emptyState() {
  return { version: STATE_VERSION, marks: [], strokes: [], outputSha256: null };
}

function sanitizeMark(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim().slice(0, 100) : randomUUID();
  return {
    id,
    page: Number.isInteger(raw.page) && raw.page > 0 ? raw.page : 1,
    x: finiteNumber(raw.x) ? round2(raw.x) : 0,
    y: finiteNumber(raw.y) ? round2(raw.y) : 0,
    width: finiteNumber(raw.width) ? clampNumber(raw.width, 20, 2000) : 200,
    fontSize: finiteNumber(raw.fontSize) ? clampNumber(raw.fontSize, 4, 72) : 12,
    note: normalizeText(raw.note, MAX_NOTE),
    answer: normalizeText(raw.answer, MAX_ANSWER),
    context: normalizeText(raw.context, MAX_CONTEXT),
    bakedAnswer: typeof raw.bakedAnswer === 'string' ? raw.bakedAnswer.slice(0, MAX_ANSWER) : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso(),
  };
}

function sanitizeStroke(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim().slice(0, 100) : randomUUID();
  const page = Number.isInteger(raw.page) && raw.page > 0 ? raw.page : 1;
  const color = typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color)
    ? raw.color.toLowerCase()
    : DEFAULT_STROKE_COLOR;
  const width = finiteNumber(raw.width) ? clampNumber(raw.width, 0.5, 24) : 2.5;
  const points = [];
  if (Array.isArray(raw.points)) {
    for (const point of raw.points) {
      if (!Array.isArray(point) || point.length < 2 || !finiteNumber(point[0]) || !finiteNumber(point[1])) continue;
      points.push([round2(point[0]), round2(point[1])]);
      if (points.length >= MAX_STROKE_POINTS) break;
    }
  }
  if (points.length === 0) return null;
  const now = nowIso();
  return {
    id,
    page,
    color,
    width,
    points,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: now,
  };
}

async function readState(absPdf) {
  let raw;
  try {
    raw = await fsp.readFile(absPdf + STATE_SUFFIX, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return emptyState();
    throw error;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Файл отметок повреждён: некорректный JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Файл отметок повреждён.');
  if (data.version !== STATE_VERSION) throw new Error('Неподдерживаемая версия файла отметок.');
  const marks = Array.isArray(data.marks) ? data.marks.map(sanitizeMark).filter(Boolean) : [];
  const strokes = Array.isArray(data.strokes) ? data.strokes.map(sanitizeStroke).filter(Boolean).slice(0, MAX_STROKES) : [];
  return {
    version: STATE_VERSION,
    marks,
    strokes,
    outputSha256: typeof data.outputSha256 === 'string' ? data.outputSha256 : null,
  };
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

async function writeState(absPdf, state) {
  await writeAtomic(absPdf + STATE_SUFFIX, `${JSON.stringify(state, null, 2)}\n`);
}

async function fileStampOf(absPdf) {
  const stat = await fsp.stat(absPdf);
  return `${stat.mtimeMs}:${stat.size}`;
}

async function fileExists(file) {
  try {
    await fsp.access(file);
    return true;
  } catch {
    return false;
  }
}

async function removeFileIfExists(file) {
  try {
    await fsp.unlink(file);
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error;
  }
}

function isBakedMark(mark) {
  return typeof mark.bakedAnswer === 'string' && mark.bakedAnswer !== '';
}

function audioMimeForName(fileName) {
  const extension = path.extname(String(fileName)).slice(1).toLowerCase();
  return AUDIO_MIME.get(extension) || null;
}

function pdfText(value) {
  if (!value) return '';
  try {
    if (typeof value.decodeText === 'function') return value.decodeText();
  } catch {}
  try {
    if (typeof value.asString === 'function') return value.asString();
  } catch {}
  return '';
}

function fileSpecName(spec, fallback) {
  if (!(spec instanceof PDFDict)) return fallback;
  for (const key of ['UF', 'F']) {
    const value = spec.lookup(PDFName.of(key));
    if (value) {
      const text = pdfText(value);
      if (text) return text;
    }
  }
  return fallback;
}

function fileSpecStream(spec) {
  if (!(spec instanceof PDFDict)) return null;
  const ef = spec.lookup(PDFName.of('EF'));
  if (!(ef instanceof PDFDict)) return null;
  const stream = ef.lookup(PDFName.of('F'));
  return stream instanceof PDFRawStream ? stream : null;
}

/**
 * Parse RichMedia audio annotations and the embedded audio files of one PDF.
 * The parsed pdf-lib document is cached for the most recently opened audio PDF
 * so subsequent range requests only decode the requested MP3.
 */
async function parseAudioDocument(target) {
  const stamp = await fileStampOf(target.abs);
  if (audioCache && audioCache.abs === target.abs && audioCache.stamp === stamp) return audioCache;

  const bytes = await fsp.readFile(target.abs);
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    return { abs: target.abs, stamp, doc: null, tracks: [], files: new Map(), fileList: [], decoded: new Map() };
  }

  const files = new Map();
  const root = doc.catalog;
  const names = root.lookup(PDFName.of('Names'));
  const embedded = names instanceof PDFDict ? names.lookup(PDFName.of('EmbeddedFiles')) : undefined;
  const embeddedPairs = embedded instanceof PDFDict ? embedded.lookup(PDFName.of('Names')) : undefined;
  if (embeddedPairs instanceof PDFArray) {
    for (let i = 0; i + 1 < embeddedPairs.size(); i += 2) {
      const keyName = pdfText(embeddedPairs.lookup(i));
      const spec = embeddedPairs.lookup(i + 1);
      if (!(spec instanceof PDFDict)) continue;
      const fileName = fileSpecName(spec, keyName);
      const mime = audioMimeForName(fileName);
      const stream = fileSpecStream(spec);
      if (!mime || !stream || files.has(fileName)) continue;
      files.set(fileName, { stream, mime, fileName });
    }
  }

  const tracks = [];
  const seenIds = new Set();
  const pages = doc.getPages();
  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    const annots = pages[pageIndex].node.lookup(PDFName.of('Annots'));
    if (!(annots instanceof PDFArray)) continue;
    for (let annotIndex = 0; annotIndex < annots.size(); annotIndex += 1) {
      const annot = annots.lookup(annotIndex);
      if (!(annot instanceof PDFDict)) continue;
      const subtype = annot.lookup(PDFName.of('Subtype'));
      if (!subtype || subtype.asString() !== '/RichMedia') continue;
      const content = annot.lookup(PDFName.of('RichMediaContent'));
      if (!(content instanceof PDFDict)) continue;
      const assets = content.lookup(PDFName.of('Assets'));
      const assetNames = assets instanceof PDFDict ? assets.lookup(PDFName.of('Names')) : undefined;
      if (!(assetNames instanceof PDFArray)) continue;
      const rectArray = annot.lookup(PDFName.of('Rect'));
      if (!(rectArray instanceof PDFArray) || rectArray.size() < 4) continue;

      let rect;
      try {
        rect = [0, 1, 2, 3].map((index) => rectArray.lookup(index).asNumber());
      } catch {
        continue;
      }
      if (!rect.every((value) => Number.isFinite(value))) continue;

      const contents = pdfText(annot.lookup(PDFName.of('Contents')));
      const title = pdfText(annot.lookup(PDFName.of('T'))) || contents;
      let id = pdfText(annot.lookup(PDFName.of('NM'))) || `audio-${pageIndex + 1}-${tracks.length}`;
      if (seenIds.has(id)) {
        let suffix = 2;
        while (seenIds.has(`${id}-${suffix}`)) suffix += 1;
        id = `${id}-${suffix}`;
      }

      for (let i = 0; i + 1 < assetNames.size(); i += 2) {
        const assetKey = pdfText(assetNames.lookup(i));
        const spec = assetNames.lookup(i + 1);
        if (!(spec instanceof PDFDict)) continue;
        const fileName = fileSpecName(spec, assetKey);
        const mime = audioMimeForName(fileName);
        const stream = fileSpecStream(spec);
        if (!mime || !stream) continue;
        if (!files.has(fileName)) files.set(fileName, { stream, mime, fileName });
        seenIds.add(id);
        tracks.push({
          id,
          page: pageIndex + 1,
          rect,
          title: title || fileName,
          contents,
          file: fileName,
          mime,
        });
        break;
      }
    }
  }

  tracks.sort((left, right) => left.page - right.page || right.rect[3] - left.rect[3] || left.rect[0] - right.rect[0]);
  const fileList = [...files.values()]
    .map((file) => ({ name: file.fileName, mime: file.mime }))
    .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }));
  const result = {
    abs: target.abs,
    stamp,
    doc,
    tracks,
    files,
    fileList,
    decoded: new Map(),
  };
  if (tracks.length > 0 || files.size > 0) audioCache = result;
  return result;
}

/**
 * Decode one embedded audio file. Decoded bytes are cached for the lifetime of
 * the cached PDF document (until another audio PDF replaces it or the file
 * changes on disk).
 */
async function loadAudioFile(target, fileName) {
  const audio = await parseAudioDocument(target);
  const file = audio.files.get(fileName);
  if (!file) return null;
  let buffer = audio.decoded.get(fileName);
  if (!buffer) {
    const decoded = decodePDFRawStream(file.stream).decode();
    buffer = Buffer.from(decoded);
    audio.decoded.set(fileName, buffer);
  }
  return { buffer, mime: file.mime, fileName: file.fileName };
}

function sortMarks(marks) {
  return [...marks].sort((left, right) => left.page - right.page || right.y - left.y || left.x - right.x
    || String(left.createdAt).localeCompare(String(right.createdAt)) || left.id.localeCompare(right.id));
}

function publicMark(mark) {
  return {
    id: mark.id,
    page: mark.page,
    x: round2(mark.x),
    y: round2(mark.y),
    width: round2(mark.width),
    fontSize: mark.fontSize,
    note: mark.note,
    answer: mark.answer,
    context: mark.context,
    applied: mark.answer !== '' && mark.bakedAnswer === mark.answer,
    createdAt: mark.createdAt,
    updatedAt: mark.updatedAt,
  };
}

function publicMarks(state) {
  return sortMarks(state.marks).map(publicMark);
}

function publicStroke(stroke) {
  return {
    id: stroke.id,
    page: stroke.page,
    color: stroke.color,
    width: round2(stroke.width),
    points: stroke.points.map((point) => [round2(point[0]), round2(point[1])]),
    createdAt: stroke.createdAt,
  };
}

function publicStrokes(state) {
  return state.strokes.map(publicStroke);
}

function pdfColorFromHex(value) {
  const match = /^#([0-9a-fA-F]{6})$/.exec(String(value));
  if (!match) return rgb(0.05, 0.25, 0.6);
  const color = Number.parseInt(match[1], 16);
  return rgb(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
}

function inkPointCount(strokes) {
  return strokes.reduce((total, stroke) => total + stroke.points.length, 0);
}

// ---------------------------------------------------------------------------
// Path resolution (one authority for tool and browser route)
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
  if (!exec || !exec.agent) throw new Error('pdf_answers доступен только агенту с рабочей папкой.');
  return hostCtx.workingDirectory.ensure(exec.agent, exec.signal);
}

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

async function listWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  return {
    target,
    state,
    marks: publicMarks(state),
    strokes: publicStrokes(state),
    fileStamp: await fileStampOf(target.abs),
  };
}

async function upsertWorkspace(cwd, relativePath, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('Некорректные данные отметки.');
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  const now = nowIso();
  let mark;

  if (typeof patch.id === 'string' && patch.id.trim() !== '') {
    const id = patch.id.trim();
    mark = state.marks.find((entry) => entry.id === id);
    if (!mark) throw new Error(`Отметка ${id} не найдена.`);
    if (patch.page !== undefined) mark.page = requirePositiveInt(patch.page, 'page');
    if (patch.x !== undefined) {
      if (!finiteNumber(patch.x)) throw new Error('x: ожидается число.');
      mark.x = round2(patch.x);
    }
    if (patch.y !== undefined) {
      if (!finiteNumber(patch.y)) throw new Error('y: ожидается число.');
      mark.y = round2(patch.y);
    }
    if (patch.width !== undefined) {
      if (!finiteNumber(patch.width)) throw new Error('width: ожидается число.');
      mark.width = clampNumber(patch.width, 20, 2000);
    }
    if (patch.fontSize !== undefined) {
      if (!finiteNumber(patch.fontSize)) throw new Error('fontSize: ожидается число.');
      mark.fontSize = clampNumber(patch.fontSize, 4, 72);
    }
    if (patch.note !== undefined) mark.note = normalizeText(patch.note, MAX_NOTE);
    if (patch.answer !== undefined) mark.answer = normalizeText(patch.answer, MAX_ANSWER);
    if (patch.context !== undefined) mark.context = normalizeText(patch.context, MAX_CONTEXT);
    mark.updatedAt = now;
  } else {
    if (state.marks.length >= MAX_MARKS) throw new Error(`Достигнут предел: ${MAX_MARKS} отметок на файл.`);
    const page = requirePositiveInt(patch.page, 'page');
    if (!finiteNumber(patch.x) || !finiteNumber(patch.y)) throw new Error('Для новой отметки нужны координаты x и y.');
    mark = {
      id: randomUUID(),
      page,
      x: round2(patch.x),
      y: round2(patch.y),
      width: finiteNumber(patch.width) ? clampNumber(patch.width, 20, 2000) : 200,
      fontSize: finiteNumber(patch.fontSize) ? clampNumber(patch.fontSize, 4, 72) : 12,
      note: normalizeText(patch.note, MAX_NOTE),
      answer: normalizeText(patch.answer, MAX_ANSWER),
      context: normalizeText(patch.context, MAX_CONTEXT),
      bakedAnswer: null,
      createdAt: now,
      updatedAt: now,
    };
    state.marks.push(mark);
  }

  await writeState(target.abs, state);
  return {
    target,
    state,
    marks: publicMarks(state),
    markId: mark.id,
    mark: publicMark(mark),
    fileStamp: await fileStampOf(target.abs),
  };
}

async function addStrokeWorkspace(cwd, relativePath, rawStroke) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  const stroke = sanitizeStroke(rawStroke);
  if (!stroke) throw new Error('Пустой рисунок: нужна хотя бы одна точка.');
  const existingIndex = state.strokes.findIndex((entry) => entry.id === stroke.id);
  const strokes = state.strokes.slice();
  if (existingIndex >= 0) strokes[existingIndex] = stroke;
  else strokes.push(stroke);
  if (strokes.length > MAX_STROKES) throw new Error(`Достигнут предел: ${MAX_STROKES} рисунков на файл.`);
  if (inkPointCount(strokes) > MAX_TOTAL_INK_POINTS) {
    throw new Error('Слишком много точек рисования на файл.');
  }
  state.strokes = strokes;
  await writeState(target.abs, state);
  return {
    target,
    state,
    stroke: publicStroke(stroke),
    strokes: publicStrokes(state),
    fileStamp: await fileStampOf(target.abs),
  };
}

async function removeStrokeWorkspace(cwd, relativePath, id) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  if (typeof id !== 'string' || id.trim() === '') throw new Error('Укажите id рисунка.');
  state.strokes = state.strokes.filter((stroke) => stroke.id !== id.trim());
  await writeState(target.abs, state);
  return {
    target,
    state,
    strokes: publicStrokes(state),
    fileStamp: await fileStampOf(target.abs),
  };
}

async function clearStrokesWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  state.strokes = [];
  await writeState(target.abs, state);
  return {
    target,
    state,
    strokes: [],
    fileStamp: await fileStampOf(target.abs),
  };
}

async function removeWorkspace(cwd, relativePath, id) {
  if (typeof id !== 'string' || id.trim() === '') throw new Error('Укажите id отметки.');
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  const before = state.marks.length;
  state.marks = state.marks.filter((mark) => mark.id !== id.trim());
  if (state.marks.length === before) throw new Error(`Отметка ${id} не найдена.`);
  await writeState(target.abs, state);
  return { target, state, marks: publicMarks(state), fileStamp: await fileStampOf(target.abs) };
}

async function readFontBytes() {
  if (!cachedFontBytes) cachedFontBytes = await fsp.readFile(FONT_FILE);
  return cachedFontBytes;
}

function wrapAnswer(text, font, size, maxWidth) {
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

function fitAnswer(text, font, pageWidth, pageHeight, mark) {
  const margin = 10;
  let x = clampNumber(finiteNumber(mark.x) ? mark.x : margin, margin, Math.max(margin, pageWidth - margin - 20));
  let width = finiteNumber(mark.width) ? mark.width : Math.min(260, pageWidth - x - margin);
  width = clampNumber(width, 20, Math.max(20, pageWidth - x - margin));
  let size = finiteNumber(mark.fontSize) ? clampNumber(mark.fontSize, 6, 48) : 12;
  let lines;
  let lineHeight;
  let firstBaseline;
  let truncated = false;

  for (;;) {
    lines = wrapAnswer(text, font, size, width);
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
    const requested = finiteNumber(mark.y) ? mark.y : pageHeight - margin - size * 0.9;
    firstBaseline = clampNumber(requested, minLast + (lines.length - 1) * lineHeight, maxFirst);
    break;
  }
  return { x, y: firstBaseline, width, size, lines, lineHeight, truncated };
}

async function applyWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  const sorted = sortMarks(state.marks);
  const hasAnswers = sorted.some((mark) => mark.answer.trim() !== '');
  const hasBaked = sorted.some((mark) => isBakedMark(mark));
  const hasStrokes = state.strokes.length > 0;
  const basePath = target.abs + BASE_SUFFIX;
  const baseExists = await fileExists(basePath);
  const currentBytes = await fsp.readFile(target.abs);
  const currentHash = sha256(currentBytes);
  let baseBytes;
  let baseHash;

  if (!hasAnswers && !hasBaked && !hasStrokes) {
    if (!baseExists) {
      return {
        appliedCount: 0,
        strokeCount: 0,
        baseExists: false,
        message: 'Нет ответов и рисунков: вшивать нечего.',
        marks: publicMarks(state),
        strokes: publicStrokes(state),
        fileStamp: await fileStampOf(target.abs),
      };
    }
    baseBytes = await fsp.readFile(basePath);
    baseHash = sha256(baseBytes);
    if (currentHash === baseHash) {
      return {
        appliedCount: 0,
        strokeCount: 0,
        baseExists: true,
        message: 'Нет ответов и рисунков: вшивать нечего.',
        marks: publicMarks(state),
        strokes: publicStrokes(state),
        fileStamp: await fileStampOf(target.abs),
      };
    }
    // Earlier answers or drawings are still baked into the working PDF; fall through to rebuild from the backup.
  }

  if (!baseExists) {
    if (state.outputSha256 !== null || hasBaked) {
      throw new Error('Базовый файл PDF не найден, но PDF уже заполнялся. Удалите файл отметок, чтобы начать заново, либо верните базовый файл.');
    }
    baseBytes = currentBytes;
    baseHash = currentHash;
  } else {
    if (baseBytes === undefined) {
      baseBytes = await fsp.readFile(basePath);
      baseHash = sha256(baseBytes);
    }
    if (state.outputSha256 === null) {
      throw new Error('Найден базовый файл без записи о прошлом заполнении. Удалите базовый файл и файл отметок, чтобы начать заново.');
    }
    if (currentHash !== state.outputSha256 && currentHash !== baseHash) {
      throw new Error('PDF изменён вне плагина после последнего вшивания. Чтобы не потерять правки, откройте копию файла без соседних .answers.json/.pawwork-base или удалите их и начните заново.');
    }
  }

  let pdfDocument;
  try {
    pdfDocument = await PDFDocument.load(baseBytes);
  } catch {
    throw new Error('Не удалось открыть PDF для редактирования: файл повреждён или защищён паролем.');
  }
  pdfDocument.registerFontkit(fontkit);
  const font = await pdfDocument.embedFont(await readFontBytes(), { subset: true });
  const pages = pdfDocument.getPages();
  const warnings = [];
  let appliedCount = 0;
  let strokeCount = 0;

  for (const mark of sorted) {
    const pageIndex = mark.page - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) {
      warnings.push(`отметка ${mark.id} пропущена: страницы ${mark.page} нет`);
      continue;
    }
    if (mark.answer.trim() === '') {
      mark.bakedAnswer = null;
      continue;
    }
    const page = pages[pageIndex];
    const { width, height } = page.getSize();
    const fit = fitAnswer(mark.answer, font, width, height, mark);
    fit.lines.forEach((line, index) => {
      if (line === '') return;
      page.drawText(line, {
        x: fit.x,
        y: fit.y - index * fit.lineHeight,
        size: fit.size,
        font,
        color: ANSWER_COLOR,
      });
    });
    mark.bakedAnswer = mark.answer;
    appliedCount += 1;
    if (fit.truncated) warnings.push(`отметка ${mark.id}: текст обрезан по высоте страницы`);
  }

  for (const stroke of state.strokes) {
    const pageIndex = stroke.page - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) {
      warnings.push(`рисунок ${stroke.id} пропущен: страницы ${stroke.page} нет`);
      continue;
    }
    const page = pages[pageIndex];
    const color = pdfColorFromHex(stroke.color);
    const points = stroke.points.length === 1
      ? [stroke.points[0], [stroke.points[0][0] + 0.01, stroke.points[0][1]]]
      : stroke.points;
    for (let index = 1; index < points.length; index += 1) {
      page.drawLine({
        start: { x: points[index - 1][0], y: points[index - 1][1] },
        end: { x: points[index][0], y: points[index][1] },
        thickness: stroke.width,
        color,
        lineCap: LineCapStyle.Round,
      });
    }
    strokeCount += 1;
  }

  const outputBytes = await pdfDocument.save({ useObjectStreams: true, updateFieldAppearances: false });
  if (!baseExists) await writeAtomic(basePath, baseBytes);
  await writeAtomic(target.abs, outputBytes);
  state.outputSha256 = sha256(outputBytes);
  await writeState(target.abs, state);

  const warningText = warnings.length > 0 ? ` Внимание: ${warnings.join('; ')}.` : '';
  const parts = [];
  if (appliedCount > 0) parts.push(`Вшито ответов: ${appliedCount}.`);
  if (strokeCount > 0) parts.push(`Вшито рисунков: ${strokeCount}.`);
  if (parts.length === 0) {
    parts.push(hasAnswers || hasStrokes
      ? 'Вшивать нечего: подходящих страниц не найдено.'
      : 'Текст ответов и рисунки убраны из PDF.');
  }
  const message = `${parts.join(' ')}${warningText}`;
  return {
    appliedCount,
    strokeCount,
    baseExists: true,
    message,
    marks: publicMarks(state),
    strokes: publicStrokes(state),
    fileStamp: await fileStampOf(target.abs),
  };
}

async function rollbackDocumentWorkspace(cwd, relativePath) {
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  const basePath = target.abs + BASE_SUFFIX;
  const baseExists = await fileExists(basePath);

  if (!baseExists) {
    const hasBaked = state.outputSha256 !== null || state.marks.some(isBakedMark);
    if (hasBaked) {
      throw new Error('Бэкап не найден, но PDF уже заполнялся. Откройте копию файла без соседних .answers.json/.pawwork-base или удалите их и начните заново.');
    }
    const markCount = state.marks.length;
    const strokeCount = state.strokes.length;
    await removeFileIfExists(target.abs + STATE_SUFFIX);
    let message = 'Откатывать нечего: отметок, рисунков и бэкапа нет.';
    if (markCount > 0 && strokeCount > 0) {
      message = `Удалены отметки (${markCount}) и рисунки (${strokeCount}); документ не изменялся.`;
    } else if (markCount > 0) {
      message = `Отметки удалены (${markCount}); документ не изменялся.`;
    } else if (strokeCount > 0) {
      message = `Рисунки удалены (${strokeCount}); документ не изменялся.`;
    }
    return {
      baseExists: false,
      fileStamp: await fileStampOf(target.abs),
      marks: [],
      strokes: [],
      message,
    };
  }

  const baseBytes = await fsp.readFile(basePath);
  await writeAtomic(target.abs, baseBytes);
  await removeFileIfExists(target.abs + STATE_SUFFIX);
  await removeFileIfExists(basePath);
  return {
    baseExists: false,
    fileStamp: await fileStampOf(target.abs),
    marks: [],
    strokes: [],
    message: 'Документ возвращён к оригиналу из бэкапа; отметки, ответы и рисунки удалены.',
  };
}

async function rollbackMarkWorkspace(cwd, relativePath, id) {
  if (typeof id !== 'string' || id.trim() === '') throw new Error('Укажите id отметки.');
  const target = await resolvePdfFile(cwd, relativePath);
  const state = await readState(target.abs);
  const mark = state.marks.find((entry) => entry.id === id.trim());
  if (!mark) throw new Error(`Отметка ${id} не найдена.`);
  const markWasBaked = isBakedMark(mark);
  const basePath = target.abs + BASE_SUFFIX;

  if (markWasBaked) {
    const baseExists = await fileExists(basePath);
    if (!baseExists) throw new Error('Бэкап не найден, невозможно убрать вшитый текст этой отметки.');
    const baseHash = sha256(await fsp.readFile(basePath));
    const currentHash = sha256(await fsp.readFile(target.abs));
    if (state.outputSha256 === null) {
      throw new Error('Найден базовый файл без записи о прошлом заполнении. Удалите базовый файл и файл отметок, чтобы начать заново.');
    }
    if (currentHash !== state.outputSha256 && currentHash !== baseHash) {
      throw new Error('PDF изменён вне плагина после последнего вшивания. Чтобы не потерять правки, откройте копию файла без соседних .answers.json/.pawwork-base или удалите их и начните заново.');
    }
  }

  state.marks = state.marks.filter((entry) => entry.id !== id.trim());
  await writeState(target.abs, state);

  if (!markWasBaked) {
    return {
      baseExists: await fileExists(basePath),
      fileStamp: await fileStampOf(target.abs),
      marks: publicMarks(state),
      strokes: publicStrokes(state),
      message: 'Отметка откачена.',
    };
  }

  const applied = await applyWorkspace(cwd, relativePath);
  return {
    baseExists: applied.baseExists,
    fileStamp: applied.fileStamp,
    marks: applied.marks,
    strokes: applied.strokes,
    message: `Отметка откачена. ${applied.message}`,
  };
}

// ---------------------------------------------------------------------------
// Agent tool
// ---------------------------------------------------------------------------

const TOOL_DESCRIPTION = [
  'Read and fill the user\'s marked places in a PDF workbook on this computer.',
  'The user places markers in the right-sidebar "PDF Answers" panel and types text right at the marked spot. Each marker has a page, PDF-space coordinates, an inline answer (the text to insert at that spot), an optional task note for the AI, and text-size settings.',
  'Call `list` to see every marker (including the text found near the mark and whether its answer is already inserted).',
  'If a marker already has a non-empty answer, treat it as the user\'s own text: keep its wording unchanged and call `apply` to insert it. Do not rewrite or improve it unless the user asks.',
  'If a marker has an empty answer and a task note, generate the answer and save it with `set` (pass the marker id and answer).',
  'The user may also draw pen strokes directly on pages; those are stored separately from markers and baked into the PDF by `apply`. `list` does not return stroke geometry, so do not try to edit drawings.',
  'If the user asks to insert text they wrote or dictated in chat, save that exact text as the marker\'s answer with `set` (pass the marker id and answer), then call `apply`.',
  'If a marker has only a note and the note is clearly the finished text the user wants inserted rather than a task, copy it unchanged into the answer with `set`.',
  'When the user wrote an answer themselves, save that text with `set` instead of inventing another one.',
  'After saving answers, call `apply` once to insert all answers into the PDF at their marked places.',
  '`remove` deletes a marker; its inserted text disappears on the next `apply`.',
  '`rollback` with an id undoes that single marker: it removes the marker and immediately rebuilds the PDF from the backup so its inserted text disappears; the other markers stay.',
  '`rollback` without an id restores the whole PDF from the original backup (the document without inserted answers) and clears every marker; only do that when the user explicitly asks to roll the document back, because all markers and answers are discarded.',
  'Paths may be relative to the workspace or absolute (for example a PDF the user picked from the Desktop); the plugin edits the file where it lives and keeps its `.answers.json` sidecar next to it. Coordinates are PDF points from the page\'s lower-left corner; prefer existing markers rather than guessing positions.',
  'Keep generated answers concise enough for the marked area and use line breaks where the workbook expects them.',
].join(' ');

const MARK_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'page', 'x', 'y', 'width', 'fontSize', 'note', 'answer', 'context', 'applied', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string' },
    page: { type: 'integer' },
    x: { type: 'number' },
    y: { type: 'number' },
    width: { type: 'number' },
    fontSize: { type: 'number' },
    note: { type: 'string' },
    answer: { type: 'string' },
    context: { type: 'string' },
    applied: { type: 'boolean' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
  },
};

function createTool(hostCtx) {
  return {
    name: 'pdf_answers',
    description: TOOL_DESCRIPTION,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['action', 'path'],
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'set', 'apply', 'remove', 'rollback'],
          description: 'list: read markers; set: create/update a marker; apply: insert saved answers into the PDF; remove: delete a marker without rebuilding; rollback: undo one marker (with id) or restore the whole original PDF (without id).',
        },
        path: {
          type: 'string',
          description: 'PDF path: relative to the workspace (e.g. "workbook.pdf") or an absolute local path (e.g. "C:\\\\Users\\\\me\\\\Desktop\\\\workbook.pdf").',
        },
        id: {
          type: 'string',
          description: 'Existing marker id for set/remove/rollback. Omit id for a whole-document rollback.',
        },
        page: {
          type: 'integer',
          description: 'For set: 1-based page number (required when adding a marker).',
        },
        x: {
          type: 'number',
          description: 'For set: horizontal position in PDF points from the page left (required when adding a marker).',
        },
        y: {
          type: 'number',
          description: 'For set: vertical position in PDF points from the page bottom (required when adding a marker).',
        },
        width: {
          type: 'number',
          description: 'For set: answer box width in PDF points (default 200).',
        },
        fontSize: {
          type: 'number',
          description: 'For set: answer font size in PDF points (default 12).',
        },
        note: {
          type: 'string',
          description: 'For set: optional task/instruction for the AI; this text is not inserted into the PDF.',
        },
        answer: {
          type: 'string',
          description: 'For set: the text to insert into the PDF at the marker (normally the text the user typed inline). Line breaks are allowed.',
        },
        context: {
          type: 'string',
          description: 'For set: optional surrounding text to keep with the marker.',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok', 'message', 'marks'],
        properties: {
          ok: { type: 'boolean' },
          message: { type: 'string' },
          marks: { type: 'array', items: MARK_OUTPUT_SCHEMA },
        },
      },
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }];
      },
    },
    presentCall(args) {
      const action = args && typeof args === 'object' && typeof args.action === 'string' ? args.action : 'pdf_answers';
      return { card: 'generic', title: `PDF-ответы: ${action}`, kind: 'other', rawInput: args };
    },
    async execute(args, exec) {
      const input = args && typeof args === 'object' ? args : {};
      const action = typeof input.action === 'string' ? input.action : '';
      const cwd = await toolCwd(hostCtx, exec);
      if (action === 'list') {
        const result = await listWorkspace(cwd, input.path);
        const counts = [];
        if (result.marks.length > 0) counts.push(`Отметок: ${result.marks.length}.`);
        if (result.strokes.length > 0) counts.push(`Рисунков: ${result.strokes.length}.`);
        return {
          ok: true,
          message: counts.length > 0 ? counts.join(' ') : 'Отметок и рисунков нет.',
          marks: result.marks,
        };
      }
      if (action === 'set') {
        const patch = {};
        for (const key of ['id', 'page', 'x', 'y', 'width', 'fontSize', 'note', 'answer', 'context']) {
          if (input[key] !== undefined) patch[key] = input[key];
        }
        const result = await upsertWorkspace(cwd, input.path, patch);
        return {
          ok: true,
          message: `Отметка ${result.markId} сохранена.`,
          marks: result.marks,
        };
      }
      if (action === 'remove') {
        const result = await removeWorkspace(cwd, input.path, input.id);
        return {
          ok: true,
          message: `Отметка ${input.id} удалена.`,
          marks: result.marks,
        };
      }
      if (action === 'apply') {
        const result = await applyWorkspace(cwd, input.path);
        return { ok: true, message: result.message, marks: result.marks };
      }
      if (action === 'rollback') {
        const result = typeof input.id === 'string' && input.id.trim() !== ''
          ? await rollbackMarkWorkspace(cwd, input.path, input.id)
          : await rollbackDocumentWorkspace(cwd, input.path);
        return { ok: true, message: result.message, marks: result.marks };
      }
      throw new Error('Неизвестное действие pdf_answers. Используйте list, set, apply, remove или rollback.');
    },
  };
}

// ---------------------------------------------------------------------------
// Browser routes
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

function getPdfjsRoot() {
  if (cachedPdfjsRoot) return cachedPdfjsRoot;
  for (const specifier of ['pdfjs-dist/build/pdf.mjs', 'pdfjs-dist/legacy/build/pdf.mjs', 'pdfjs-dist/package.json']) {
    try {
      const resolved = require.resolve(specifier);
      const candidate = specifier.endsWith('package.json')
        ? path.dirname(resolved)
        : path.resolve(path.dirname(resolved), '..');
      if (existsSync(path.join(candidate, 'build', 'pdf.mjs')) || existsSync(path.join(candidate, 'legacy', 'build', 'pdf.mjs'))) {
        cachedPdfjsRoot = candidate;
        return candidate;
      }
    } catch {}
  }
  throw new Error('pdfjs-dist не найден в зависимостях плагина.');
}

function contentTypeFor(file) {
  switch (path.extname(file).toLowerCase()) {
    case '.mjs':
    case '.js':
      return 'text/javascript; charset=utf-8';
    case '.json':
      return 'application/json; charset=utf-8';
    case '.wasm':
      return 'application/wasm';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.bcmap':
    case '.pfb':
    case '.ttf':
    case '.otf':
    case '.bin':
      return 'application/octet-stream';
    default:
      return 'application/octet-stream';
  }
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
      const url = new URL(req.url ?? '/', 'http://pdf-answers.invalid');
      const cwd = sessionCwd(hostCtx, url.searchParams.get('sessionId') ?? '');
      const result = await listWorkspace(cwd, url.searchParams.get('path') ?? '');
      return {
        ok: true,
        marks: result.marks,
        fileStamp: result.fileStamp,
        baseExists: await fileExists(result.target.abs + BASE_SUFFIX),
      };
    }),
  }), 'pdf-answers: GET state');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/save`,
    handler: guard(async (req, res) => {
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      if (body.action === 'remove') {
        const result = await removeWorkspace(cwd, body.path, body.id);
        return {
          ok: true,
          marks: result.marks,
          markId: null,
          fileStamp: result.fileStamp,
          baseExists: await fileExists(result.target.abs + BASE_SUFFIX),
        };
      }
      if (body.action === undefined || body.action === 'upsert') {
        const result = await upsertWorkspace(cwd, body.path, body.mark);
        return {
          ok: true,
          marks: result.marks,
          markId: result.markId,
          fileStamp: result.fileStamp,
          baseExists: await fileExists(result.target.abs + BASE_SUFFIX),
        };
      }
      throw new Error('Неизвестное действие сохранения.');
    }),
  }), 'pdf-answers: POST save');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/ink`,
    handler: guard(async (req, res) => {
      if (req.method === 'GET') {
        const url = new URL(req.url ?? '/', 'http://pdf-answers.invalid');
        const cwd = sessionCwd(hostCtx, url.searchParams.get('sessionId') ?? '');
        const target = await resolvePdfFile(cwd, url.searchParams.get('path') ?? '');
        const state = await readState(target.abs);
        return {
          ok: true,
          strokes: publicStrokes(state),
          fileStamp: await fileStampOf(target.abs),
        };
      }
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'GET, POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      if (body.action === 'add') {
        const result = await addStrokeWorkspace(cwd, body.path, body.stroke);
        return {
          ok: true,
          stroke: result.stroke,
          strokes: result.strokes,
          fileStamp: result.fileStamp,
        };
      }
      if (body.action === 'remove') {
        const result = await removeStrokeWorkspace(cwd, body.path, body.id);
        return { ok: true, strokes: result.strokes, fileStamp: result.fileStamp };
      }
      if (body.action === 'clear') {
        const result = await clearStrokesWorkspace(cwd, body.path);
        return { ok: true, strokes: result.strokes, fileStamp: result.fileStamp };
      }
      throw new Error('Неизвестное действие рисования.');
    }),
  }), 'pdf-answers: ink');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/apply`,
    handler: guard(async (req, res) => {
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      const result = await applyWorkspace(cwd, body.path);
      return {
        ok: true,
        message: result.message,
        marks: result.marks,
        strokes: result.strokes || [],
        fileStamp: result.fileStamp,
        baseExists: result.baseExists,
      };
    }),
  }), 'pdf-answers: POST apply');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/rollback`,
    handler: guard(async (req, res) => {
      if (req.method !== 'POST') return sendMethodNotAllowed(res, 'POST');
      const body = await readJsonBody(req);
      const cwd = sessionCwd(hostCtx, body.sessionId);
      const result = typeof body.id === 'string' && body.id.trim() !== ''
        ? await rollbackMarkWorkspace(cwd, body.path, body.id)
        : await rollbackDocumentWorkspace(cwd, body.path);
      return {
        ok: true,
        message: result.message,
        marks: result.marks,
        strokes: result.strokes || [],
        fileStamp: result.fileStamp,
        baseExists: result.baseExists,
      };
    }),
  }), 'pdf-answers: POST rollback');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/audio`,
    handler: guard(async (req, res) => {
      if (req.method !== 'GET') return sendMethodNotAllowed(res, 'GET');
      const url = new URL(req.url ?? '/', 'http://pdf-answers.invalid');
      const cwd = sessionCwd(hostCtx, url.searchParams.get('sessionId') ?? '');
      const target = await resolvePdfFile(cwd, url.searchParams.get('path') ?? '');
      const audio = await parseAudioDocument(target);
      return { ok: true, tracks: audio.tracks, files: audio.fileList };
    }),
  }), 'pdf-answers: GET audio');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'exact',
    path: `${API_PREFIX}/audio/stream`,
    handler: async (req, res) => {
      if (reject(req, res)) return;
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendMethodNotAllowed(res, 'GET, HEAD');
      try {
        const url = new URL(req.url ?? '/', 'http://pdf-answers.invalid');
        const cwd = sessionCwd(hostCtx, url.searchParams.get('sessionId') ?? '');
        const target = await resolvePdfFile(cwd, url.searchParams.get('path') ?? '');
        const audio = await loadAudioFile(target, url.searchParams.get('name') ?? '');
        if (!audio) {
          sendJson(res, 404, { ok: false, error: 'Аудиофайл не найден в PDF.' });
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', audio.mime);
        res.setHeader('Content-Length', String(audio.buffer.length));
        res.setHeader('Cache-Control', 'private, max-age=3600');
        if (req.method === 'HEAD') res.end();
        else res.end(audio.buffer);
      } catch (error) {
        if (!res.headersSent) sendJson(res, 404, { ok: false, error: messageOf(error) });
        else if (!res.writableEnded) res.end();
      }
    },
  }), 'pdf-answers: audio stream');

  webCtx.effect(() => webCtx.webServer.register({
    kind: 'prefix',
    path: PDFJS_PREFIX,
    handler: async (req, res) => {
      if (reject(req, res)) return;
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendMethodNotAllowed(res, 'GET, HEAD');
      try {
        const url = new URL(req.url ?? '/', 'http://pdf-answers.invalid');
        const relative = decodeURIComponent(url.pathname.slice(PDFJS_PREFIX.length + 1));
        const normalized = path.posix.normalize(relative);
        const allowed = ['build/', 'standard_fonts/', 'cmaps/', 'wasm/'];
        if (!allowed.some((prefix) => normalized.startsWith(prefix))) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const root = getPdfjsRoot();
        const file = path.resolve(root, normalized);
        const within = path.relative(root, file);
        if (within === '' || within.startsWith('..') || path.isAbsolute(within)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const data = await fsp.readFile(file);
        res.statusCode = 200;
        res.setHeader('Content-Type', contentTypeFor(file));
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.setHeader('Content-Length', String(data.length));
        if (req.method === 'HEAD') res.end();
        else res.end(data);
      } catch {
        if (!res.headersSent) {
          res.statusCode = 404;
          res.end();
        }
      }
    },
  }), 'pdf-answers: pdfjs assets');
}

