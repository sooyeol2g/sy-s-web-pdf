#!/usr/bin/env node
/*
 * SY scan card — 빌드가 끝난 dist/ 의 홈 화면 HTML 에 "스캔하기" 카드를 넣는다.
 * (스캔 앱은 별도 사이트 scan.sooyeol2g.com, 레포 sy-s-web-scan)
 *
 * 원본 소스(index.html, main.ts)는 건드리지 않는다. sy-recolor.mjs 처럼
 * vercel.json 의 buildCommand 에서 `npm run build` 다음에 실행된다.
 *
 * 도구 목록(#tool-grid)은 main.ts 가 실행 중에 비우고 다시 그리므로,
 * 카드는 그 바로 앞(#grid-view 안)에 따로 넣는다.
 *
 * 환경변수 SY_SCAN_CARD
 * - soon (기본값): "준비 중" 배지, 링크 없음 (스캔 앱이 비공개 기간일 때)
 * - on           : scan.sooyeol2g.com 으로 가는 링크
 * - off          : 카드 넣지 않음
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIST = process.argv[2] || 'dist';
const MODE = (process.env.SY_SCAN_CARD || 'soon').toLowerCase();
const SCAN_URL = process.env.SY_SCAN_URL || 'https://scan.sooyeol2g.com';
const MARK = 'id="sy-scan-card"';

if (!['soon', 'on', 'off'].includes(MODE)) {
  console.error(
    `[sy-scan-card] SY_SCAN_CARD 값이 이상해요: ${MODE} (soon|on|off)`
  );
  process.exit(1);
}

function card() {
  const soon = MODE === 'soon';
  const tag = soon ? 'div' : 'a';
  const attrs = soon
    ? 'aria-disabled="true"'
    : `href="${SCAN_URL}" rel="noopener"`;
  const badge = soon
    ? '<span class="sy-scan-card__badge">준비 중</span>'
    : '<span class="sy-scan-card__arrow" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span>';
  return (
    `<${tag} ${MARK} class="sy-scan-card${soon ? ' is-soon' : ''}" ${attrs}>` +
    '<span class="sy-scan-card__icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg></span>' +
    '<span class="sy-scan-card__body">' +
    '<b class="sy-scan-card__title">스캔하기</b>' +
    '<span class="sy-scan-card__desc">카메라·사진으로 문서를 찍어 PDF로 · scan.sooyeol2g.com</span>' +
    '</span>' +
    badge +
    `</${tag}>`
  );
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (extname(p) === '.html') out.push(p);
  }
  return out;
}

// <div ... id="tool-grid" ...> 여는 태그 (속성 순서·줄바꿈과 상관없이)
const GRID_RE = /<div\b[^>]*\bid=["']tool-grid["'][^>]*>/;
// 이전 실행에서 넣은 카드 (다시 실행해도 중복되지 않게)
const OLD_RE = /<(a|div) id="sy-scan-card"[\s\S]*?<\/\1>/;

let changed = 0;
for (const file of walk(DIST)) {
  let html = readFileSync(file, 'utf8');
  if (!GRID_RE.test(html) && !html.includes(MARK)) continue;
  html = html.replace(OLD_RE, '');
  if (MODE !== 'off') html = html.replace(GRID_RE, (m) => card() + m);
  writeFileSync(file, html);
  changed++;
}

console.log(`[sy-scan-card] mode=${MODE}, ${changed}개 HTML 처리`);
