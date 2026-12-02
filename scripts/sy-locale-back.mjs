#!/usr/bin/env node
/*
 * SY locale-back — 빌드가 끝난 dist/ 의 HTML 중 "도구 목록으로 돌아가기"
 * 버튼(#back-to-tools)이 있는 페이지에 public/sy/locale-back.js 를 붙인다.
 * 원본 소스는 건드리지 않는다. vercel.json buildCommand 에서 실행된다.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] || 'dist';
const TAG = '<script src="/sy/locale-back.js" defer></script>';

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === 'docs' || name === 'assets') continue;
      yield* walk(p);
    } else if (name.endsWith('.html')) yield p;
  }
}

let added = 0;
for (const p of walk(DIST)) {
  const html = readFileSync(p, 'utf8');
  if (!html.includes('id="back-to-tools"') || html.includes(TAG)) continue;
  const i = html.indexOf('</head>');
  if (i === -1) continue;
  writeFileSync(p, html.slice(0, i) + TAG + html.slice(i));
  added++;
}
console.log(`[sy-locale-back] script added to ${added} pages`);
