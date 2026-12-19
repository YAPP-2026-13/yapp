// S03 대타 상세 · A02 경매 상세 — Figma 34:292
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, Button, CtaBar, Dot, Icon, InfoRow, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import mapArt from "../assets/img/s03-location-map.svg";
import pinTail from "../assets/icons/s03-pin-tail.svg";
import locationWhite from "../assets/icons/s03-location-white.svg";
import soloGroup from "../assets/icons/s03-solo-group.svg";
import "./S03.css";

// 가짜 데이터 (Figma 예시 값)
const SHIFT = {
  store: "카페 소복 성수점",
  category: "카페",
  deadline: "마감까지 3시간",
  address: "서울 성동구 성수이로 00",
  distance: "1.2km",
  base: "75,000원",
  extra: "+20,000원",
  total: "95,000원 (예상)",
  applicants: "4명",
  remaining: "3시간 12분",
  auctionEnd: "12/24 22:00",
  confirmBy: "12/25 08:00",
  work: [
    ["근무일", "12월 25일 (금)"],
    ["시간", "10:00 – 18:00"],
    ["휴게", "1시간"],
    ["업무", "음료 제조, 포스 계산"],
    ["필요한 경력", "카페 6개월 이상"],
    ["복장과 준비물", "검정 상의, 보건증"],
    ["유의사항", "오픈 30분 전 도착"],
  ] as const,
};

export default function S03() {
  const navigate = useNavigate();
  const apply = () => navigate({ to: "/shifts/$shiftId/apply", params: { shiftId: "r1" } });

  return (
    <Screen>
      <AppBar title="대타 상세" back />
      <main className="ds-body s03-body">
        <div className="s03-map">
          <img src={mapArt} alt="" className="art" />
          <div className="pin">
            <div className="bubble">
              <span className="label t-label-xs-md">{SHIFT.store}</span>
              <img src={pinTail} width={14} height={7} alt="" />
            </div>
            <span className="marker">
              <img src={locationWhite} width={20} height={20} alt="" />
            </span>
          </div>
          <button type="button" className="map-btn t-label-xs-md">
            지도 보기
            <Icon name="chevron-right" size={18} />
          </button>
        </div>

        <header className="ds-stack" style={{ gap: 6 }}>
          <div className="ds-row" style={{ gap: 6, flexWrap: "wrap" }}>
            <Badge tone="gold">{SHIFT.category}</Badge>
            <Badge tone="green">협상 가능</Badge>
            <Badge tone="red">{SHIFT.deadline}</Badge>
            <span className="s03-badge-muted t-label-xs-md">비공개 입찰</span>
          </div>
          <h2 className="t-heading-xl c-strong">{SHIFT.store}</h2>
          <div className="ds-meta t-body-s c-alt">
            <span>{SHIFT.address}</span>
            <Dot />
            <span>{SHIFT.distance}</span>
          </div>
        </header>

        <section className="s03-pay">
          <p className="t-heading-s c-strong">보상</p>
          <PayRow label="기본 급여" value={[SHIFT.base, "사장님 확정"]} />
          <PayRow label="첫 추가 보상" value={[SHIFT.extra, "요청자 지급"]} />
          <PayRow label="총 보상" value={[SHIFT.total]} highlight />
          <p className="t-body-xs note">
            희망 추가 보상을 제안할 수 있어요.
            <br />
            마감 전까지 다시 제안할 수 있어요.
          </p>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="경매 현황" />
          <div className="s03-stats">
            <div className="stat">
              <span className="tile">
                <img src={soloGroup} width={24} height={24} alt="" />
              </span>
              <p className="t-heading-l c-strong">{SHIFT.applicants}</p>
              <p className="t-label-xs-md c-alt">지원자</p>
            </div>
            <div className="stat">
              <span className="tile">
                <Icon name="money-candle" className="s03-candle" />
              </span>
              <p className="t-heading-l c-strong">{SHIFT.remaining}</p>
              <p className="t-label-xs-md c-alt">경매 마감까지</p>
            </div>
          </div>
          <InfoRow label="경매 마감" value={SHIFT.auctionEnd} />
          <InfoRow label="근무 확정 기한" value={SHIFT.confirmBy} />
          <div className="ds-row" style={{ gap: 6, alignItems: "flex-start" }}>
            <Icon name="lock" size={18} />
            <p className="t-body-xs c-alt">비공개 입찰이에요. 다른 지원자의 제안 금액과 개인정보는 볼 수 없어요.</p>
          </div>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="근무 정보" />
          {SHIFT.work.map(([k, v]) => (
            <InfoRow key={k} label={k} value={v} />
          ))}
        </section>
      </main>

      <CtaBar hint={`경매 마감까지 ${SHIFT.remaining} 남았어요`}>
        <Button variant="secondary" onClick={() => navigate({ to: "/deals" })}>
          이 조건으로 지원
        </Button>
        <Button onClick={apply}>보상 제안하기</Button>
      </CtaBar>
    </Screen>
  );
}

function PayRow({ label, value, highlight = false }: { label: string; value: string[]; highlight?: boolean }) {
  return (
    <div className="s03-pay-row">
      <span className="k t-body-s">{label}</span>
      <span className={`v t-body-s${highlight ? " hl" : ""}`}>
        {value.map((v, i) => (
          <span key={v} className="ds-row" style={{ gap: 6 }}>
            {i > 0 && <Dot />}
            {v}
          </span>
        ))}
      </span>
    </div>
  );
}
