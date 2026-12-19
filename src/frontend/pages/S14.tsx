// S14 근무자 상세 — Figma 38:804
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, CtaBar, Dot, HourTimeline, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import "./S14.css";

const WORKER = {
  name: "정우진",
  stats: ["신뢰도 4.7", "완료 거래 8건", "취소 0건"],
  range: [10, 20] as [number, number],
  conditions: [
    { label: "활동 지역", values: ["성수동", "건대입구", "3km"] },
    { label: "근무 분야", values: ["카페, 판매"] },
    { label: "경력", values: ["카페 1년", "보건증"] },
    { label: "희망 보상", values: ["시급 13,000원 이상"] },
    { label: "근무 방식", values: ["일반 근무", "대기 모두 가능"] },
    { label: "긴급 대응", values: ["호출 후 30분 내 도착"] },
  ],
};

export default function S14() {
  const navigate = useNavigate();
  const { workerId = "w1" } = useParams({ strict: false }) as { workerId?: string };

  return (
    <Screen>
      <AppBar title="근무자 상세" back />
      <Body gap={24}>
        <div className="ds-row" style={{ gap: 14 }}>
          <CharAvatar character="elf" size={64} />
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <p className="t-heading-l c-strong">{WORKER.name}</p>
            <Meta items={WORKER.stats} className="t-body-xs c-alt" />
            <div className="ds-row" style={{ gap: 6 }}>
              <Badge tone="red">30분 내 도착 가능</Badge>
              <Badge>대기 가능</Badge>
            </div>
          </div>
        </div>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 8 }}>
          <SectionTitle title="12/25 근무 가능 시간" />
          <HourTimeline readOnly range={WORKER.range} />
          <Meta items={["10:00 – 20:00", "최소 4시간"]} className="t-body-s c-strong" />
        </section>

        <SectionDivider />

        <section className="ds-stack s14-conditions" style={{ gap: 10 }}>
          <SectionTitle title="희망 조건" />
          {WORKER.conditions.map((c) => (
            <InfoRow
              key={c.label}
              label={c.label}
              value={
                <span className="s14-values">
                  {c.values.map((v, i) => (
                    <span key={v} className="s14-value">
                      {i > 0 && <Dot />}
                      {v}
                    </span>
                  ))}
                </span>
              }
            />
          ))}
        </section>
      </Body>

      <CtaBar hint="기존 알바생과 사장님 모두 직접 제안할 수 있어요">
        <Button onClick={() => navigate({ to: `/workers/${workerId}/offer` })}>근무 제안하기</Button>
      </CtaBar>
    </Screen>
  );
}
