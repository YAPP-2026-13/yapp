// 화면 목록 — Figma Wireframe 페이지의 프레임과 1:1로 맞춘다. (figma = 노드 ID)
// 라우터(router.tsx)와 화면 모음(/screens)이 이 목록을 쓴다.
export type ScreenMeta = { id: string; name: string; path: string; figma: string; group: string };

export const SCREENS: ScreenMeta[] = [
  { id: "LND", name: "랜딩", path: "/welcome", figma: "", group: "로그인·회원가입" },
  { id: "L01", name: "로그인", path: "/login", figma: "132:2741", group: "로그인·회원가입" },
  { id: "L02", name: "회원가입 · 계정 만들기", path: "/signup", figma: "138:2790", group: "로그인·회원가입" },
  { id: "L03", name: "회원가입 · 역할 선택", path: "/signup/role", figma: "138:2839", group: "로그인·회원가입" },

  { id: "S01", name: "홈 · 대타 찾기", path: "/", figma: "34:40", group: "① 대타 요청자" },
  { id: "N01", name: "알림", path: "/notifications", figma: "214:3160", group: "① 대타 요청자" },
  { id: "M01", name: "시세 상세", path: "/market", figma: "214:3207", group: "① 대타 요청자" },
  { id: "S01L", name: "대타 전체 목록", path: "/shifts", figma: "214:3348", group: "① 대타 요청자" },
  { id: "S02", name: "필터", path: "/filter", figma: "34:206", group: "① 대타 요청자" },
  { id: "S04", name: "대타 등록 · 경매 조건 설정", path: "/shifts/new", figma: "35:254", group: "① 대타 요청자" },
  { id: "S07", name: "지원자 목록", path: "/shifts/$shiftId/applicants", figma: "36:379", group: "① 대타 요청자" },
  { id: "S08", name: "지원자 상세 · 보상 협상", path: "/applicants/$applicantId", figma: "36:462", group: "① 대타 요청자" },
  { id: "S09", name: "승인 링크 공유", path: "/shifts/$shiftId/share", figma: "36:535", group: "① 대타 요청자" },
  { id: "S11", name: "최종 선택", path: "/shifts/$shiftId/select", figma: "37:544", group: "① 대타 요청자" },
  { id: "S12", name: "거래 확정 · 낙찰 조건", path: "/shifts/$shiftId/confirm", figma: "37:619", group: "① 대타 요청자" },
  { id: "A07a", name: "경매 종료 · 낙찰", path: "/result/won", figma: "57:1023", group: "① 대타 요청자" },
  { id: "S13", name: "내 거래", path: "/deals", figma: "38:675", group: "① 대타 요청자" },

  { id: "S03", name: "대타 상세 · 경매 상세", path: "/shifts/$shiftId", figma: "34:292", group: "② 대타 근무자" },
  { id: "S06", name: "대타 지원 · 입찰 등록", path: "/shifts/$shiftId/apply", figma: "35:493", group: "② 대타 근무자" },
  { id: "A05", name: "보상 협상 · 근무자", path: "/bids/$bidId/negotiate", figma: "55:911", group: "② 대타 근무자" },
  { id: "A06", name: "최종 낙찰 확인 · 근무자", path: "/bids/$bidId/final", figma: "55:1008", group: "② 대타 근무자" },
  { id: "S05", name: "근무 가능 시간 등록", path: "/availability", figma: "35:353", group: "② 대타 근무자" },
  { id: "RS1", name: "이력서 등록", path: "/my/resume/new", figma: "80:1756", group: "② 대타 근무자" },
  { id: "RS1E", name: "이력서 수정", path: "/my/resume/edit", figma: "80:1756", group: "② 대타 근무자" },
  { id: "RS2", name: "내 이력서 상세", path: "/my/resume", figma: "80:1764", group: "② 대타 근무자" },
  { id: "MY", name: "마이페이지 · 이력서 등록 완료", path: "/my", figma: "80:1760", group: "② 대타 근무자" },
  { id: "S16", name: "프로필 이미지 꾸미기", path: "/my/profile-image", figma: "146:2820", group: "② 대타 근무자" },

  { id: "S10", name: "사업주 승인", path: "/approve/$token", figma: "37:463", group: "③ 사업주" },

  { id: "S01B", name: "홈 · 근무 가능 인력", path: "/workers", figma: "38:587", group: "④ 직접 제안" },
  { id: "S14", name: "근무자 상세", path: "/workers/$workerId", figma: "38:804", group: "④ 직접 제안" },
  { id: "S15", name: "근무 제안", path: "/workers/$workerId/offer", figma: "38:880", group: "④ 직접 제안" },

  { id: "A07b", name: "경매 종료 · 유찰", path: "/result/unsold", figma: "57:1107", group: "⑤ 경매 종료" },
  { id: "A07c", name: "경매 종료 · 거래 만료", path: "/result/expired", figma: "57:1144", group: "⑤ 경매 종료" },
  { id: "A07d", name: "경매 종료 · 낙찰 실패 (근무자)", path: "/result/lost", figma: "57:1203", group: "⑤ 경매 종료" },

  { id: "C01", name: "채팅 목록", path: "/chat", figma: "69:1145", group: "채팅" },
  { id: "C02", name: "채팅방", path: "/chat/$roomId", figma: "69:1210", group: "채팅" },
];

// 경로의 $파라미터를 예시 값으로 채운다 (화면 모음·확인 보드용)
export const samplePath = (path: string) =>
  path.replace("$shiftId", "r1").replace("$applicantId", "b1").replace("$token", "own-r1").replace("$bidId", "b1").replace("$workerId", "w1").replace("$roomId", "c1");

export const figmaUrl = (node: string) =>
  `https://www.figma.com/design/UEDru8o1rfZg4CkqDewfcj/?node-id=${node.replace(":", "-")}`;
