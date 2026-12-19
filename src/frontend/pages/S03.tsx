// S03 대타 상세 · A02 경매 상세 — Figma 34:292
// GET /shifts/:id. shift:<id> 이벤트(지원·마감)가 오면 다시 부른다. "이 조건으로 지원" = POST /shifts/:id/bids {}
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Button, CtaBar, Dot, Icon, InfoRow, MapView, Screen, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { directionsUrl, distanceLabel, hasCoords, useMyLocation } from "../lib/geo.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import { Pending } from "./_pending.tsx";
import mapArt from "../assets/img/s03-location-map.svg";
import pinTail from "../assets/icons/s03-pin-tail.svg";
import locationWhite from "../assets/icons/s03-location-white.svg";
import soloGroup from "../assets/icons/s03-solo-group.svg";
import "./S03.css";

export default function S03() {
  const navigate = useNavigate();
  const { shiftId = "r1" } = useParams({ strict: false }) as { shiftId?: string };
  const { me } = useMe();
  const q = useQuery(() => api.shiftDetail(shiftId), [shiftId]);
  useTopic(me ? `shift:${shiftId}` : null, () => q.reload());
  const applyAsIs = useAction(async () => {
    if (isMock()) return navigate({ to: "/deals" });
    const bid = await api.apply(shiftId, {});
    navigate({ to: `/bids/${bid.id}/negotiate` });
  });
  const { here } = useMyLocation();
  const SHIFT = q.data;
  if (!SHIFT) return <Pending q={q} title="대타 상세" />;
  const spot = hasCoords(SHIFT) ? { lat: SHIFT.lat, lng: SHIFT.lng } : null;
  const away = spot ? distanceLabel(here, spot) : "";
  // 실제 모드의 distance 는 동네 이름, 목 모드는 "1.2km" — 좌표가 있으면 계산한 거리로 바꾼다
  const meta = [SHIFT.address, ...(away && /km$|m$/.test(SHIFT.distance) ? [] : [SHIFT.distance]), away].filter(Boolean);
  const apply = () => navigate({ to: "/shifts/$shiftId/apply", params: { shiftId } });

  return (
    <Screen>
      <AppBar title="대타 상세" back />
      <main className="ds-body s03-body">
        {!spot && (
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
        )}

        <header className="ds-stack" style={{ gap: 6 }}>
          <div className="ds-row" style={{ gap: 6, flexWrap: "wrap" }}>
            <Badge tone="gold">{SHIFT.category}</Badge>
            {SHIFT.negotiable && <Badge tone="green">협상 가능</Badge>}
            <Badge tone="red">{SHIFT.deadline}</Badge>
            <span className="s03-badge-muted t-label-xs-md">비공개 입찰</span>
          </div>
          <h2 className="t-heading-xl c-strong">{SHIFT.store}</h2>
          <div className="ds-meta t-body-s c-alt">
            {meta.map((m, i) => (
              <span key={m} className="ds-row" style={{ gap: 6 }}>
                {i > 0 && <Dot />}
                {m}
              </span>
            ))}
          </div>
          {spot && (
            <div className="s03-live-map">
              <MapView center={spot} zoom={16} height={168} interactive={false} markers={[{ id: SHIFT.id, lat: spot.lat, lng: spot.lng, label: SHIFT.store }]} />
              <a className="map-btn t-label-xs-md" href={directionsUrl(spot)} target="_blank" rel="noreferrer">
                길찾기
                <Icon name="chevron-right" size={18} />
              </a>
            </div>
          )}
        </header>

        <section className="s03-pay">
          <p className="t-heading-s c-white">보상</p>
          <PayRow label="기본 급여" value={[SHIFT.base, "사장님 확정"]} />
          <PayRow label="첫 추가 보상" value={[SHIFT.extra, "요청자 지급"]} />
          <PayRow label="총 보상" value={[SHIFT.total]} highlight />
          <p className="t-body-xs note">희망 추가 보상을 제안할 수 있어요. 마감 전까지 다시 제안할 수 있어요.</p>
        </section>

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

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="근무 정보" />
          {SHIFT.work.map(([k, v]) => (
            <InfoRow key={k} label={k} value={v} />
          ))}
        </section>
      </main>

      {SHIFT.isMine ? (
        <CtaBar hint="내가 올린 대타예요">
          <Button onClick={() => navigate({ to: `/shifts/${shiftId}/applicants` })}>지원자 보기</Button>
        </CtaBar>
      ) : SHIFT.myBidId ? (
        <CtaBar hint="이미 지원한 대타예요">
          <Button onClick={() => navigate({ to: `/bids/${SHIFT.myBidId}/negotiate` })}>내 지원 보기</Button>
        </CtaBar>
      ) : (
        <CtaBar hint={applyAsIs.error ?? (SHIFT.biddingOpen ? `경매 마감까지 ${SHIFT.remaining} 남았어요` : "경매가 마감됐어요")}>
          <Button variant="secondary" disabled={!SHIFT.biddingOpen || applyAsIs.pending} onClick={() => applyAsIs.run()}>
            이 조건으로 지원
          </Button>
          {SHIFT.negotiable && (
            <Button disabled={!SHIFT.biddingOpen} onClick={apply}>
              보상 제안하기
            </Button>
          )}
        </CtaBar>
      )}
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
