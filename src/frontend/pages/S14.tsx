// S14 근무자 상세 — Figma 38:804
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, CtaBar, Dot, HourTimeline, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { findWorker } from "../mocks/people.ts";
import "./S14.css";

const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function S14() {
  const navigate = useNavigate();
  const { workerId } = useParams({ strict: false }) as { workerId?: string };
  const worker = findWorker(workerId);

  return (
    <Screen>
      <AppBar title="근무자 상세" back />
      <Body gap={24}>
        <div className="ds-row" style={{ gap: 14 }}>
          <CharAvatar character={worker.character} size={64} />
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <p className="t-heading-l c-strong">{worker.name}</p>
            <Meta items={worker.stats} className="t-body-xs c-alt" />
            <div className="ds-row" style={{ gap: 6 }}>
              {worker.badges.map((b) => (
                <Badge key={b.label} tone={b.urgent ? "red" : undefined}>
                  {b.label}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 8 }}>
          <SectionTitle title="12/25 근무 가능 시간" />
          <HourTimeline readOnly range={worker.range} />
          <Meta items={[`${hour(worker.range[0])} – ${hour(worker.range[1])}`, worker.minHours]} className="t-body-s c-strong" />
        </section>

        <SectionDivider />

        <section className="ds-stack s14-conditions" style={{ gap: 10 }}>
          <SectionTitle title="희망 조건" />
          {worker.conditions.map((c) => (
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
        <Button onClick={() => navigate({ to: `/workers/${worker.id}/offer` })}>근무 제안하기</Button>
      </CtaBar>
    </Screen>
  );
}
