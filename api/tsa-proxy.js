// 타임스탬프(TSA) 중계 (pdf.sooyeol2g.com 전용).
// 브라우저는 HTTPS 페이지에서 http:// TSA 로 요청할 수 없고(혼합 콘텐츠), https TSA 도 대부분 CORS 를 안 열어 둔다.
// 그래서 같은 사이트의 이 함수가 대신 보내고 응답을 돌려준다.
//
//   POST /api/tsa-proxy?url=<TSA 주소>   RFC 3161 타임스탬프 요청
//
// 열린 프록시가 되지 않게:
// - 미리 정한 TSA 호스트만 (리다이렉트도 직접 따라가며 매 단계 호스트 확인)
// - 응답은 항상 application/timestamp-reply + 다운로드 처리 (사이트 주소에서 HTML·스크립트로 해석되지 않게)
// - 요청·응답 크기 제한 (응답은 받는 도중에 끊는다)

const TSA_HOSTS = new Set([
  'timestamp.digicert.com',
  'timestamp.sectigo.com',
  'ts.ssl.com',
  'freetsa.org',
  'tsa.mesign.com',
]);

const MAX_BODY = 64 * 1024; // 타임스탬프 요청은 수백 바이트
const MAX_RESPONSE = 64 * 1024; // 타임스탬프 응답은 수 KB
const MAX_REDIRECTS = 3;

function bad(status, message) {
  return new Response(message, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function allowedUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    if (u.port && u.port !== '80' && u.port !== '443') return null;
    return TSA_HOSTS.has(u.hostname.toLowerCase()) ? u : null;
  } catch {
    return null;
  }
}

/** 응답 본문을 최대 limit 바이트까지만 읽는다. 넘으면 null */
async function readLimited(res, limit) {
  if (!res.body) return new Uint8Array(0);
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

export async function POST(request) {
  const raw = new URL(request.url).searchParams.get('url');
  let u = raw ? allowedUrl(raw) : null;
  if (!u) return bad(400, 'TSA host not allowed');
  const type = request.headers.get('content-type') || '';
  if (!type.startsWith('application/timestamp-query')) {
    return bad(415, 'expected application/timestamp-query');
  }
  const body = await request.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > MAX_BODY) {
    return bad(413, 'bad request size');
  }

  try {
    let upstream;
    for (let hop = 0; ; hop++) {
      upstream = await fetch(u, {
        method: 'POST',
        headers: { 'content-type': 'application/timestamp-query' },
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      });
      if (upstream.status < 300 || upstream.status >= 400) break;
      // 리다이렉트: 다음 주소도 허용된 TSA 호스트여야 한다
      const next = upstream.headers.get('location');
      const nu = next ? allowedUrl(new URL(next, u).toString()) : null;
      if (!nu || hop >= MAX_REDIRECTS)
        return bad(502, 'TSA redirect not allowed');
      u = nu;
    }
    const data = await readLimited(upstream, MAX_RESPONSE);
    if (!data) return bad(502, 'TSA response too large');
    return new Response(data, {
      status: upstream.ok ? 200 : 502,
      headers: {
        'content-type': 'application/timestamp-reply',
        'content-disposition': 'attachment',
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store',
      },
    });
  } catch (e) {
    return bad(
      502,
      `TSA request failed: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}
