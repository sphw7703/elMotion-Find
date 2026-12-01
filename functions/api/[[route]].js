// Cloudflare Pages Functions: /api/* → 공공데이터 프록시
// Pages 프로젝트 설정 > 환경변수에 SERVICE_KEY 를 등록하세요.
import { handleApi, ApiError } from '../../api-core.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  try {
    const data = await handleApi(url.pathname, url.searchParams, env.SERVICE_KEY);
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500;
    return Response.json({ error: err.message || '서버 오류', code: err.code }, { status });
  }
}
