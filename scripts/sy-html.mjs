#!/usr/bin/env node
/*
 * SY html — 빌드가 끝난 dist/ 의 HTML 을 SY 사이트에 맞게 손본다.
 * 원본 소스는 건드리지 않는다. vercel.json buildCommand 에서 실행된다.
 *
 * 1. "도구 목록으로 돌아가기" 버튼(#back-to-tools)이 있는 페이지에
 *    public/sy/locale-back.js 를 붙인다 (언어 페이지에서 언어 유지).
 * 2. <head> 의 브랜드 흔적을 바꾼다 (공유 미리보기·홈 화면 앱 이름).
 *    - <title>, title/og:title/twitter:title 의 "BentoPDF" → "SY PDF"
 *    - og:site_name → "SY PDF", author → "SY"
 *    - og:image / twitter:image → /images/sy-og.png
 *    - twitter:site(@BentoPDF) 줄 삭제
 *    - apple-mobile-web-app-title → "SY PDF" (아이패드 홈 화면 이름)
 *    - theme-color 가 없으면 #0a0a0d 로 추가
 *    - 파비콘·애플 아이콘 주소에 ?v=3 (1년 캐시라 그림이 바뀌면 숫자를 올린다)
 *    본문(<body>)과 푸터의 "BentoPDF(AGPL-3.0) 기반" 표기는 건드리지 않는다.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] || 'dist';
const BRAND = 'SY PDF';
const OG_IMAGE = '/images/sy-og.png';
const ICON_VERSION = '3';
const LOCALE_TAG = '<script src="/sy/locale-back.js" defer></script>';

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === 'docs' || name === 'assets') continue;
      yield* walk(p);
    } else if (name.endsWith('.html')) yield p;
  }
}

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return m ? m[1].toLowerCase() : '';
};
const setContent = (tag, value) =>
  tag.replace(/\bcontent\s*=\s*"[^"]*"/i, `content="${value}"`);
const rebrand = (s) => s.replace(/Bento\s?PDF/g, BRAND);
const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};

function fixHead(head) {
  // 새 미리보기 이미지는 이 사이트 주소(SITE_URL, 없으면 canonical) 기준으로
  // 만든다. 원래 이미지 주소나 canonical 이 www.bentopdf.com 인 페이지(블로그 등)도
  // 있어서 그 주소를 따라가면 안 된다
  const canonical =
    head.match(
      /<link\b[^>]*rel\s*=\s*"canonical"[^>]*href\s*=\s*"([^"]*)"/i
    )?.[1] || '';
  const siteOrigin =
    originOf(process.env.SITE_URL || '') || originOf(canonical);

  // 아이콘 주소에 버전
  head = head.replace(
    /(href\s*=\s*"[^"?]*\/(?:favicon\.svg|favicon\.ico|favicon-\d+x\d+\.png|apple-touch-icon\.png))"/gi,
    `$1?v=${ICON_VERSION}"`
  );

  // <title>
  head = head.replace(
    /<title>([^<]*)<\/title>/i,
    (m, t) => `<title>${rebrand(t)}</title>`
  );

  head = head.replace(/<meta\b[^>]*>/gi, (tag) => {
    const key = attr(tag, 'property') || attr(tag, 'name');
    switch (key) {
      case 'title':
      case 'og:title':
      case 'twitter:title':
      case 'description':
      case 'og:description':
      case 'twitter:description':
        return rebrand(tag);
      case 'og:site_name':
      case 'application-name':
      case 'apple-mobile-web-app-title':
        return setContent(tag, BRAND);
      case 'author':
        return setContent(tag, 'SY');
      case 'og:image':
      case 'twitter:image':
        return setContent(tag, siteOrigin + OG_IMAGE);
      case 'twitter:site':
      case 'twitter:creator':
        return '';
      default:
        return tag;
    }
  });

  if (!/<meta\b[^>]*name\s*=\s*"theme-color"/i.test(head)) {
    head += '<meta name="theme-color" content="#0a0a0d">';
  }

  // 홈처럼 공유 미리보기 태그가 아예 없는 페이지에는 SY 미리보기를 채운다
  if (!/<meta\b[^>]*property\s*=\s*"og:image"/i.test(head)) {
    const title = (head.match(/<title>([^<]*)<\/title>/i)?.[1] || '').trim();
    const desc =
      head.match(
        /<meta\b[^>]*name\s*=\s*"description"[^>]*content\s*=\s*"([^"]*)"/i
      )?.[1] || '';
    const origin = siteOrigin;
    const ogTitle = title.includes(BRAND)
      ? title
      : title
        ? `${BRAND} — ${title}`
        : BRAND;
    head +=
      '<meta property="og:type" content="website">' +
      `<meta property="og:site_name" content="${BRAND}">` +
      `<meta property="og:title" content="${ogTitle}">` +
      (desc ? `<meta property="og:description" content="${desc}">` : '') +
      (canonical ? `<meta property="og:url" content="${canonical}">` : '') +
      `<meta property="og:image" content="${origin}${OG_IMAGE}">` +
      '<meta property="og:image:width" content="1200">' +
      '<meta property="og:image:height" content="630">' +
      '<meta name="twitter:card" content="summary_large_image">' +
      `<meta name="twitter:image" content="${origin}${OG_IMAGE}">`;
  }
  return head;
}

let pages = 0;
let localeAdded = 0;
for (const p of walk(DIST)) {
  const html = readFileSync(p, 'utf8');
  const end = html.indexOf('</head>');
  if (end === -1) continue;
  let head = fixHead(html.slice(0, end));
  if (html.includes('id="back-to-tools"') && !head.includes(LOCALE_TAG)) {
    head += LOCALE_TAG;
    localeAdded++;
  }
  const out = head + html.slice(end);
  if (out !== html) {
    writeFileSync(p, out);
    pages++;
  }
}
console.log(
  `[sy-html] ${pages} pages updated (locale-back script on ${localeAdded})`
);
