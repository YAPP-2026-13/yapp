// S03 대타 상세 · A02 경매 상세 — Figma 34:292
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Button, CtaBar, Dot, Icon, InfoRow, Screen, SectionDivider, SectionTitle, SpeechBubble } from "../ds/index.ts";
import mapArt from "../assets/img/s03-location-map.svg";
import locationWhite from "../assets/icons/s03-location-white.svg";
import clock from "../assets/icons/clock-alarm.svg";
import soloGroup from "../assets/icons/s03-solo-group.svg";
import { findShift, findShiftDetail } from "../mocks/data.ts";
import { applyTo } from "../mocks/demo.ts";
import "./S03.css";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export default function S03() {
  const navigate = useNavigate();
  const { shiftId } = useParams({ strict: false }) as { shiftId?: string };
  const shift = findShift(shiftId);
  const detail = findShiftDetail(shiftId);

  const applyAsIs = () => {
    applyTo(shift.id, detail.extra);
    navigate({ to: "/deals" });
  };

  return (
    <Screen>
      <AppBar title="대타 상세" back />
      <main className="ds-body s03-body">
        <div className="s03-map">
          <img src={mapArt} alt="" className="art" />
          <div className="pin">
            <SpeechBubble label={shift.store} />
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
            <Badge tone="gold">{shift.category}</Badge>
            <Badge tone="green">협상 가능</Badge>
            <Badge tone="red">{shift.deadline}</Badge>
            <span className="s03-badge-muted t-label-xs-md">비공개 입찰</span>
          </div>
          <h2 className="t-heading-xl c-strong">{shift.store}</h2>
          <div className="ds-meta t-body-s c-alt">
            <span>{detail.address}</span>
            <Dot />
            <span>{shift.distance}</span>
          </div>
        </header>

        <section className="s03-pay">
          <p className="t-heading-s c-strong">보상</p>
          <PayRow label="기본 급여" value={[won(detail.base), "사장님 확정"]} />
          <PayRow label="첫 추가 보상" value={[`+${won(detail.extra)}`, "요청자 지급"]} />
          <PayRow label="총 보상" value={[`${won(detail.base + detail.extra)} (예상)`]} highlight />
          <p className="t-body-xs note">마감 전까지 희망 추가 보상을 다시 제안할 수 있어요.</p>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="경매 현황" />
          <div className="s03-stats">
            <div className="stat">
              <span className="tile">
                <img src={soloGroup} width={24} height={24} alt="" />
              </span>
              <p className="t-heading-l c-strong">{shift.applicants.replace("지원자 ", "")}</p>
              <p className="t-label-xs-md c-neutral">지원자</p>
            </div>
            <div className="stat">
              <span className="tile">
                <img src={clock} width={24} height={24} alt="" />
              </span>
              <p className="t-heading-l c-strong">{detail.remaining}</p>
              <p className="t-label-xs-md c-neutral">경매 마감까지</p>
            </div>
          </div>
          <InfoRow label="경매 마감" value={detail.auctionEnd} />
          <InfoRow label="근무 확정 기한" value={detail.confirmBy} />
          <div className="ds-row" style={{ gap: 6, alignItems: "flex-start" }}>
            <Icon name="lock" size={18} />
            <p className="t-body-xs c-alt">다른 지원자의 제안 금액과 개인정보는 볼 수 없어요.</p>
          </div>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="근무 정보" />
          {detail.work.map(([k, v]) => (
            <InfoRow key={k} label={k} value={v} />
          ))}
        </section>
      </main>

      <CtaBar hint={`경매 마감까지 ${detail.remaining} 남았어요`}>
        <Button variant="secondary" onClick={applyAsIs}>
          이 조건으로 지원
        </Button>
        <Button onClick={() => navigate({ to: `/shifts/${shift.id}/apply` })}>보상 제안하기</Button>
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
