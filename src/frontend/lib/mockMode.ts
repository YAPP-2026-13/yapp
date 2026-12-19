// 목(mock) 모드 — 서버가 붙은 뒤에도 가짜 데이터로 화면을 보여주기 위한 스위치.
//
// 켜는 법: 주소 뒤에 ?mock=1  (끄기: ?mock=0)
// 한 번 켜면 그 탭(sessionStorage)에서는 화면을 옮겨 다녀도 계속 유지된다.
// /confirm 보드의 iframe은 모두 ?mock=1 로 띄운다.
//
// API 붙일 때 규칙: 화면은 fetch를 직접 쓰지 말고 lib/api.ts 의 함수를 쓴다.
// 그 함수 안에서 isMock()이면 mocks/의 데이터를, 아니면 서버 응답을 돌려준다.
const KEY = "mock-mode-v2";
const FRAME = "mock-mode-frame";

// iframe(화면 확인 보드)과 바깥 탭은 sessionStorage를 같이 쓴다.
// 그래서 iframe은 sessionStorage 대신 window.name(그 프레임 안에서만 유지)에 표시한다.
// 그래야 /confirm 을 열었다고 바깥 탭까지 목 모드로 바뀌지 않는다.
const inFrame = window.self !== window.top;

function readFlag(): boolean {
  const q = new URLSearchParams(window.location.search).get("mock");
  if (inFrame) {
    if (q === "1") window.name = FRAME;
    if (q === "0" && window.name === FRAME) window.name = "";
    return window.name === FRAME;
  }
  if (q === "1") sessionStorage.setItem(KEY, "1");
  if (q === "0") sessionStorage.removeItem(KEY);
  return sessionStorage.getItem(KEY) === "1";
}

const MOCK = readFlag();

export const isMock = () => MOCK;

/** 목 모드면 mock 값을, 아니면 실제 요청 결과를 돌려준다. */
export async function mockOr<T>(mock: T | (() => T), real: () => Promise<T>): Promise<T> {
  if (MOCK) return typeof mock === "function" ? (mock as () => T)() : mock;
  return real();
}
