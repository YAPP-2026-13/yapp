// 이력서 목 데이터 (RS1 수정 모드·RS2·마이에서 같이 씀). API 붙이면 /api 응답으로 교체.
export type Experience = { place: string; role: string; field: string; period: string; duration: string; tasks: string };
export type Resume = { name: string; fields: string[]; experiences: Experience[]; documents: string[]; intro: string };

export const FIELD_OPTIONS = ["카페", "음식점", "판매", "물류", "행사", "사무"];
export const DOC_OPTIONS = ["보건증", "운전면허", "바리스타 자격증", "위생교육 수료"];

export const MY_RESUME: Resume = {
  name: "김하린",
  fields: ["카페", "판매"],
  experiences: [
    { place: "카페 소복 성수점", role: "바리스타", field: "카페", period: "2023.03 – 2025.02", duration: "2년", tasks: "에스프레소 추출·라떼아트, 오픈/마감 정산, 신메뉴 시음 응대" },
    { place: "윈터마켓 팝업스토어", role: "판매 스태프", field: "판매", period: "2024.12", duration: "1개월", tasks: "시즌 굿즈 진열·재고 관리, 포스 계산, 주말 피크 300명 응대" },
    { place: "파스타공방 건대점", role: "홀 서빙", field: "음식점", period: "2022.07 – 2022.12", duration: "6개월", tasks: "주문·서빙, 테이블 정리, 예약 손님 안내" },
  ],
  documents: ["보건증", "바리스타 자격증"],
  intro: "크리스마스에도 웃으면서 일할 수 있어요. 바쁜 매장 경험이 많아요!",
};

/** 마이·카드용 한 줄 요약: "카페 바리스타 2년 외 2건" */
export const summarize = (r: Resume) => {
  const [first, ...rest] = r.experiences;
  if (!first) return "아직 경력이 없어요";
  return `${first.field} ${first.role} ${first.duration}${rest.length ? ` 외 ${rest.length}건` : ""}`;
};
