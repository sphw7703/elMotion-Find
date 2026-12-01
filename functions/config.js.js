// Cloudflare Pages Functions: /config.js → 카카오맵 JS 키 전달 (KAKAO_JS_KEY 환경변수)
export function onRequestGet({ env }) {
  const cfg = { kakaoKey: env.KAKAO_JS_KEY || '' };
  return new Response(`window.ELNAVI_CONFIG=${JSON.stringify(cfg)};`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
