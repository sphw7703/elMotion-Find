// 지도 둘러보기용 지역 데이터 저장소
// - 공공데이터 API 는 좌표 조회가 없어 "시군구 단위"로 목록을 받아 두고(페이지별 점진 수집),
//   주소를 지오코딩해 지도에 배치합니다. 한 번 받은 지역은 메모리에 보관합니다.
import { groupByBuilding } from './util.js';

const PAGE = 500;
const MAX_AREAS = 4;
const areas = new Map(); // key → area

async function fetchPage(sido, sigungu, page, signal) {
  const qs = new URLSearchParams({ sido, sigungu, page, size: PAGE });
  const res = await fetch(`/api/list?${qs}`, { signal });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

export const areaKey = (sido, sigungu) => `${sido}|${sigungu}`;

// "(삼평동)" · "(삼평동, 판교로)" → "삼평동"
export function dongOf(g) {
  const m = String(g.address2 || '').match(/\(([^,)]+)/);
  return m ? m[1].trim() : '';
}
// 도로명 주소에서 번지를 뗀 도로 이름 (같은 도로의 건물은 서로 가깝다)
export function roadOf(g) {
  return String(g.address1 || '').replace(/\s+\d+(-\d+)?\s*$/, '').trim();
}

export function getArea(sido, sigungu) {
  return areas.get(areaKey(sido, sigungu));
}
export function allAreas() {
  return [...areas.values()];
}

// 지역 수집을 시작(이미 있으면 재사용). 페이지가 도착할 때마다 area.version 이 올라가고 대기자가 깨어납니다.
export function ensureArea(sido, sigungu) {
  const key = areaKey(sido, sigungu);
  let a = areas.get(key);
  if (a) {
    a.used = Date.now();
    if (a.status === 'error' && Date.now() - a.failedAt > 15000) {
      areas.delete(key);
      a = null;
    } else return a;
  }
  a = { key, sido, sigungu, status: 'loading', items: [], groups: [], total: 0, pages: 0, done: 0, version: 0, used: Date.now(), waiters: [], error: '' };
  areas.set(key, a);
  // 오래 쓰지 않은 지역은 메모리에서 정리
  if (areas.size > MAX_AREAS) {
    const old = [...areas.values()].filter((x) => x !== a && x.status !== 'loading').sort((x, y) => x.used - y.used)[0];
    if (old) areas.delete(old.key);
  }
  load(a);
  return a;
}

function bump(a) {
  a.version++;
  const w = a.waiters;
  a.waiters = [];
  w.forEach((r) => r());
}

// 다음 변화(페이지 도착 / 완료)까지 대기
export function waitChange(a, ms = 4000) {
  if (a.status !== 'loading') return Promise.resolve();
  return new Promise((r) => {
    const t = setTimeout(r, ms);
    a.waiters.push(() => {
      clearTimeout(t);
      r();
    });
  });
}

async function load(a) {
  try {
    const first = await fetchPage(a.sido, a.sigungu, 1);
    a.total = first.totalCount;
    a.pages = Math.max(1, Math.ceil(first.totalCount / PAGE));
    a.items.push(...first.items);
    a.done = 1;
    a.groups = groupByBuilding(a.items);
    bump(a);
    let next = 2;
    const worker = async () => {
      while (next <= a.pages) {
        const p = next++;
        let r;
        for (let i = 0; i < 3; i++) {
          try {
            r = await fetchPage(a.sido, a.sigungu, p);
            break;
          } catch (e) {
            if (i === 2) throw e;
            await new Promise((x) => setTimeout(x, 600 * (i + 1)));
          }
        }
        a.items.push(...r.items);
        a.done++;
        a.groups = groupByBuilding(a.items);
        bump(a);
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, a.pages - 1) }, worker));
    a.status = 'done';
  } catch (e) {
    a.status = 'error';
    a.error = e.message;
    a.failedAt = Date.now();
  }
  bump(a);
}
