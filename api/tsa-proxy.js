// 타임스탬프(TSA)·인증서 중계 (pdf.sooyeol2g.com 전용).
// 브라우저는 HTTPS 페이지에서 http:// TSA 로 요청할 수 없고(혼합 콘텐츠), https TSA 도 대부분 CORS 를 안 열어 둔다.
// 그래서 같은 사이트의 이 함수가 대신 보내고 응답을 돌려준다.
//   POST /api/tsa-proxy?url=<TSA 주소>   RFC 3161 타임스탬프 요청 (허용된 TSA 호스트만)
//   GET  /api/tsa-proxy?url=<인증서 주소> 서명 검증에 필요한 발급자 인증서(.crt/.cer/.pem 등)만
// 아무 주소나 중계하는 열린 프록시가 되지 않게 호스트·경로·크기를 제한한다.

const TSA_HOSTS = new Set([
  'timestamp.digicert.com',
  'timestamp.sectigo.com',
  'ts.ssl.com',
  'freetsa.org',
  'tsa.mesign.com',
]);

const MAX_BODY = 64 * 1024; // 타임스탬프 요청은 수백 바이트
const MAX_RESPONSE = 512 * 1024;

function bad(status, message) {
  return new Response(message, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function target(request) {
  const raw = new URL(request.url).searchParams.get('url');
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    if (u.port && u.port !== '80' && u.port !== '443') return null;
    // 내부 주소로 새지 않게: IP 직접 지정·localhost·내부 도메인 거부
    const h = u.hostname.toLowerCase();
    if (
      /^[\d.]+$/.test(h) ||
      h.includes(':') ||
      h === 'localhost' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      !h.includes('.')
    )
      return null;
    return u;
  } catch {
    return null;
  }
}

async function relay(upstream) {
  const len = Number(upstream.headers.get('content-length') || 0);
  if (len > MAX_RESPONSE) return bad(502, 'upstream response too large');
  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_RESPONSE)
    return bad(502, 'upstream response too large');
  return new Response(body, {
    status: upstream.status,
    headers: {
      'content-type':
        upstream.headers.get('content-type') || 'application/octet-stream',
      'cache-control': 'no-store',
    },
  });
}

export async function POST(request) {
  const u = target(request);
  if (!u || !TSA_HOSTS.has(u.hostname)) return bad(400, 'TSA host not allowed');
  const type = request.headers.get('content-type') || '';
  if (!type.startsWith('application/timestamp-query'))
    return bad(415, 'expected application/timestamp-query');
  const body = await request.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > MAX_BODY)
    return bad(413, 'bad request size');
  try {
    const upstream = await fetch(u, {
      method: 'POST',
      headers: { 'content-type': 'application/timestamp-query' },
      body,
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    return relay(upstream);
  } catch (e) {
    return bad(
      502,
      `TSA request failed: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}

export async function GET(request) {
  const u = target(request);
  if (!u) return bad(400, 'bad url');
  // 발급자 인증서·CRL 만 (서명 라이브러리가 인증서의 AIA 주소로 가져온다)
  const path = u.pathname.toLowerCase();
  const isCert =
    /\.(crt|cer|pem|der|p7c|crl)$/.test(path) ||
    path.includes('/certs/') ||
    path.includes('caissuers');
  if (!isCert && !TSA_HOSTS.has(u.hostname))
    return bad(400, 'only certificate downloads are allowed');
  try {
    const upstream = await fetch(u, {
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    return relay(upstream);
  } catch (e) {
    return bad(
      502,
      `request failed: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}
