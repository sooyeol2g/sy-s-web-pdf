#!/usr/bin/env node
/*
 * SY recolor — 빌드가 끝난 dist/ 의 CSS(와 화면 테마용 JS 일부)에서
 * BentoPDF 원본 색을 SY Lee Design System 색으로 바꾼다.
 *
 * 원본 소스 파일은 건드리지 않고 결과물만 바꾸므로, 원본을 업데이트해도
 * 같은 규칙이 그대로 다시 적용된다. vercel.json 의 buildCommand 에서
 * `npm run build` 다음에 실행된다.
 *
 * 규칙
 * - 어두운 회색(배경/면/테두리) → bg / surface / surface-2
 * - indigo·blue 강조색 → teal accent
 * - 흰색·검정, 경고(노랑)·에러(빨강), 문서 미리보기용 밝은 색은 그대로 둔다
 * - JS 는 PDF 결과물에 들어가는 색을 건드리지 않도록, 화면 테마(뷰어·워크플로)에서만
 *   쓰는 따옴표 문자열만 바꾼다
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIST = process.argv[2] || 'dist';

// SY 토큰
const BG = '#0a0a0d';
const SURFACE = '#131318';
const SURFACE_2 = '#1a1a20';
const LINE = '#2a2a31';
const LINE_STRONG = '#3a3a42';
const TEXT_SECONDARY = '#9c9aa6';
const TEXT_SOFT = '#c4c3cb';
const TEXT_LIGHT = '#dddce2';
const TEXT_PRIMARY = '#f3f2f6';
const MUTED = '#6e6d76';
const ACCENT = '#5dcaa5';
const ACCENT_HOVER = '#1d9e75';
const ACCENT_TINT = '#9fe1cb';
const ACCENT_SELECTED = '#16302a';

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// 원본 색(hex, 소문자 6자리) → SY 색
const HEX = {
  // 배경
  222222: BG,
  '09090b': BG,
  111827: BG, // tailwind gray-900
  // 면
  '2a2a2a': SURFACE,
  '2d2d2d': SURFACE,
  '1f2937': SURFACE, // gray-800
  // 면 2 / hover
  383838: SURFACE_2,
  '3e3e40': SURFACE_2,
  374151: SURFACE_2, // gray-700
  // 선
  444444: LINE,
  '52525b': LINE,
  '4b5563': LINE, // gray-600
  737373: LINE_STRONG,
  // 글자
  '6b7280': MUTED, // gray-500
  '8d8d89': MUTED,
  '9ca3af': TEXT_SECONDARY, // gray-400
  b4b4b0: TEXT_SECONDARY,
  d1d5db: TEXT_SOFT, // gray-300
  e5e7eb: TEXT_LIGHT, // gray-200
  f3f3f1: TEXT_PRIMARY,
  f4f4f1: TEXT_PRIMARY,
  f9fafb: TEXT_PRIMARY, // gray-50
  // 강조(indigo / blue / violet)
  '6366f1': ACCENT,
  '818cf8': ACCENT,
  '4f46e5': ACCENT_HOVER,
  '4338ca': ACCENT_HOVER,
  a5b4fc: ACCENT_TINT,
  c7d2fe: ACCENT_TINT,
  '3730a3': ACCENT_SELECTED,
  '38395c': ACCENT_SELECTED,
  '3b82f6': ACCENT,
  '2563eb': ACCENT_HOVER,
  '60a5fa': ACCENT,
  '8b5cf6': ACCENT,
  a78bfa: ACCENT,
};

const RGB = new Map(
  Object.entries(HEX).map(([from, to]) => [rgb('#' + from).join(','), rgb(to)])
);

const hexRe = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g;
const rgbRe =
  /rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)/g;

function recolorCss(text) {
  let n = 0;
  text = text.replace(hexRe, (m, h) => {
    let key = h.toLowerCase();
    if (key.length === 3) key = key.replace(/./g, (c) => c + c);
    const to = HEX[key];
    if (!to) return m;
    n++;
    return to;
  });
  text = text.replace(rgbRe, (m, r, g, b, a) => {
    const to = RGB.get(`${+r},${+g},${+b}`);
    if (!to) return m;
    n++;
    return a !== undefined
      ? `rgba(${to[0]}, ${to[1]}, ${to[2]}, ${a})`
      : `rgb(${to[0]}, ${to[1]}, ${to[2]})`;
  });
  return { text, n };
}

// JS: 화면 테마에서만 쓰는 따옴표 문자열만
const JS_HEX = [
  '6366f1',
  '4f46e5',
  '4338ca',
  '818cf8',
  '38395c',
  '3730a3',
  'c7d2fe',
  '222222',
  '2a2a2a',
  '383838',
  '444444',
];
// 빌드 결과물은 문자열을 ` 로 감싸기도 해서 세 가지 따옴표 모두 본다
const jsRe = new RegExp(`(["'\`])#(${JS_HEX.join('|')})\\1`, 'gi');

// 내장 PDF 뷰어(bentopdf-viewer) 테마: 다크로 고정하고, accent 위 글자는 어둡게
function fixViewerTheme(text) {
  if (!text.includes('surfaceAlt:') || !text.includes('primaryForeground:')) {
    return { text, n: 0 };
  }
  let n = 0;
  const before = text;
  text = text.replace(
    /\{light:\{accent:\{/,
    '{preference:`dark`,light:{accent:{'
  );
  if (text !== before) n++;
  text = text.replace(
    /(primaryForeground|onAccent):(["'`])#ffffff\2/g,
    (m, k, q) => {
      n++;
      return `${k}:${q}#0a0a0d${q}`;
    }
  );
  text = text.replace(/(["'`])#737373\1/g, (m, q) => {
    n++;
    return q + LINE_STRONG + q;
  });
  if (n === 0)
    console.warn('[sy-recolor] viewer theme shape changed; check it');
  return { text, n };
}

function recolorJs(text) {
  let n = 0;
  text = text.replace(jsRe, (m, q, h) => {
    n++;
    return q + HEX[h.toLowerCase()] + q;
  });
  const v = fixViewerTheme(text);
  return { text: v.text, n: n + v.n };
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === 'docs') continue;
      yield* walk(p);
    } else yield p;
  }
}

let files = 0;
let total = 0;
for (const p of walk(DIST)) {
  const ext = extname(p);
  if (ext !== '.css' && ext !== '.js' && ext !== '.mjs') continue;
  if (p.includes('libreoffice-wasm') || p.endsWith('.min.js')) continue;
  const src = readFileSync(p, 'utf8');
  const { text, n } = ext === '.css' ? recolorCss(src) : recolorJs(src);
  if (n > 0) {
    writeFileSync(p, text);
    files++;
    total += n;
  }
}
console.log(`[sy-recolor] ${total} colors replaced in ${files} files`);
