// /api/yapp/state 자기 확인 (데이터를 바꾸지 않는다: 같은 값 PUT, 옛 rev·다른 version PUT 만 보낸다)
//   node integrations/yapp/check-api.mjs                 # 기본 http://127.0.0.1:3000
//   node integrations/yapp/check-api.mjs https://사이트주소  # 리버스 프록시 뒤에서 확인
const BASE = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/$/, '');
const URL_ = `${BASE}/api/yapp/state`;
let fails = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`); if (!ok) fails++; };
const call = async (as, method = 'GET', body) => {
  const r = await fetch(`${URL_}?as=${encodeURIComponent(as)}`, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  let b = null; try { b = await r.json(); } catch { /* JSON 아님 */ }
  return { s: r.status, b };
};
const offersOf = (st) => st.shifts.flatMap((s) => (s.applicants || []).map((a) => a.offers || []));

try {
  const own = await call('owner');
  check('GET as=owner → 200 JSON', own.s === 200 && !!own.b, `status ${own.s}`);
  if (!own.b) throw new Error('JSON 응답이 아니에요. /api 가 SOLO 서버로 가는지 보세요.');
  check('rev 숫자, version 숫자, state.shifts 배열', typeof own.b.rev === 'number' && typeof own.b.version === 'number' && Array.isArray(own.b.state?.shifts), `rev ${own.b.rev}, version ${own.b.version}, shifts ${own.b.state?.shifts?.length}`);
  check('state 에 personaId 없음', !('personaId' in own.b.state));
  check('owner 는 금액을 다 본다 (sealed 없음)', offersOf(own.b.state).every((os) => os.every((o) => !o.sealed)));

  const nobody = await call('__nobody__');
  const all = offersOf(nobody.b.state);
  check('남(as=__nobody__)에게는 지원자 금액이 가려진다', all.length === 0 || all.every((os) => os.length === 1 && os[0].sealed === true), `지원자 ${all.length}명`);

  const same = await call('owner', 'PUT', { rev: own.b.rev, state: own.b.state });
  check('같은 값 PUT → 200 unchanged, rev 그대로', same.s === 200 && same.b?.unchanged === true && same.b?.rev === own.b.rev, `status ${same.s}, rev ${same.b?.rev}`);

  const stale = await call('owner', 'PUT', { rev: own.b.rev - 1, state: own.b.state });
  check('옛 rev PUT → 409 stale_rev + 최신 state', stale.s === 409 && stale.b?.error === 'stale_rev' && Array.isArray(stale.b?.state?.shifts), `status ${stale.s}`);

  const ver = await call('owner', 'PUT', { rev: own.b.rev, state: { ...own.b.state, version: own.b.version + 1000 } });
  check('다른 version PUT → 409 version_mismatch', ver.s === 409 && ver.b?.error === 'version_mismatch', `status ${ver.s}`);
} catch (e) {
  check('요청', false, e.message);
}
console.log(fails ? `\n${fails}개 실패` : '\n모두 통과');
process.exitCode = fails ? 1 : 0; // process.exit() 는 Windows Node 24 에서 fetch 연결을 닫다가 멈출 수 있어 쓰지 않는다
