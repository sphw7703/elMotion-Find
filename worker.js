// Cloudflare Workers 진입점 (npx wrangler deploy)
// 정적 파일은 public/ 에서 제공하고, /api/* 와 /config.js 만 직접 처리합니다.
// 대시보드 > Variables and Secrets 에 SERVICE_KEY (필수), KAKAO_JS_KEY (선택)를 등록하세요.
import { handleApi, ApiError } from './api-core.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/config.js') {
      const cfg = { kakaoKey: env.KAKAO_JS_KEY || '' };
      return new Response(`window.ELNAVI_CONFIG=${JSON.stringify(cfg)};`, {
        headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }

    if (url.pathname.startsWith('/api/')) {
      try {
        const data = await handleApi(url.pathname, url.searchParams, env.SERVICE_KEY);
        return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
      } catch (err) {
        const status = err instanceof ApiError ? err.status : 500;
        return Response.json({ error: err.message || '서버 오류', code: err.code }, { status });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
