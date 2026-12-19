// S14 근무자 상세 — Figma 38:804
// GET /workers/:id — 프로필·거래 통계·가능 시간·이력서(경력 여러 건은 RS2처럼 타임라인으로)
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, CtaBar, Dot, HourTimeline, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { workersApi } from "../lib/api.workers.ts";
import { useQuery } from "../lib/query.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { Pending } from "./_pending.tsx";
import "./RS.css";
import "./S14.css";

export default function S14() {
  const navigate = useNavigate();
  const { workerId = "w1" } = useParams({ strict: false }) as { workerId?: string };
  const q = useQuery(() => workersApi.detail(workerId), [workerId]);
  const WORKER = q.data;
  if (!WORKER) return <Pending q={q} title="근무자 상세" />;

  return (
    <Screen>
      <AppBar title="근무자 상세" back />
      <Body gap={24}>
        <div className="ds-row" style={{ gap: 14 }}>
          <CharAvatar character={WORKER.character} size={64} />
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <p className="t-heading-l c-strong">{WORKER.name}</p>
            <Meta items={WORKER.stats} className="t-body-xs c-alt" />
            <div className="ds-row" style={{ gap: 6 }}>
              {WORKER.badges.map((b) => (
                <Badge key={b.label} tone={b.tone}>
                  {b.label}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 8 }}>
          <SectionTitle title={`${WORKER.dateLabel} 근무 가능 시간`} />
          <HourTimeline readOnly range={WORKER.range} />
          <Meta items={WORKER.rangeMeta} className="t-body-s c-strong" />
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

        {WORKER.resume && WORKER.resume.experiences.length > 0 && (
          <>
          <SectionDivider />
          <section className="ds-stack" style={{ gap: 10 }}>
            <SectionTitle title={`업무 경험 ${WORKER.resume.experiences.length}건`} />
            {WORKER.resume.intro && <p className="t-body-s c-normal">“{WORKER.resume.intro}”</p>}
            <ol className="rs-timeline">
              {WORKER.resume.experiences.map((e, i) => (
                <li key={i}>
                  <div className="ds-row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <strong className="t-heading-s c-strong">{e.place}</strong>
                    <Badge tone="outline">{e.field}</Badge>
                  </div>
                  <p className="t-body-s c-normal">
                    {e.role} · <b>{e.duration}</b>
                  </p>
                  <p className="t-body-xs c-alt">{e.period}</p>
                  {e.tasks && <p className="t-body-xs c-neutral rs-tasks">{e.tasks}</p>}
                </li>
              ))}
            </ol>
          </section>
          </>
        )}
      </Body>

      <CtaBar hint="기존 알바생과 사장님 모두 직접 제안할 수 있어요">
        <Button onClick={() => navigate({ to: `/workers/${workerId}/offer` })}>근무 제안하기</Button>
      </CtaBar>
    </Screen>
  );
}
