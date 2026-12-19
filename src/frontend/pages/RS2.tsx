// RS2 내 이력서 상세 — Figma 80:1764 (업무 경험 여러 건을 타임라인으로)
import { Link } from "@tanstack/react-router";
import { AppBar, Badge, Screen } from "../ds/index.ts";
import { MY_RESUME as R } from "../mocks/resume.ts";
import "./RS.css";

export default function RS2() {
  return (
    <Screen>
      <AppBar title="내 이력서" back />
      <main className="ds-body rs-body">
        <div className="ds-stack" style={{ gap: 6 }}>
          <h1 className="t-heading-l c-strong">{R.name}</h1>
          <p className="t-body-s c-alt">등록한 이력서 · 경력 {R.experiences.length}건</p>
        </div>

        <section className="rs-card">
          <div className="ds-stack" style={{ gap: 6 }}>
            <p className="t-body-xs c-alt">근무 분야</p>
            <div className="ds-row" style={{ gap: 6, flexWrap: "wrap" }}>
              {R.fields.map((f) => <Badge key={f} tone="green">{f}</Badge>)}
            </div>
          </div>
          {R.intro && (
            <div className="ds-stack" style={{ gap: 4 }}>
              <p className="t-body-xs c-alt">한 줄 소개</p>
              <p className="t-body-s c-normal">{R.intro}</p>
            </div>
          )}
        </section>

        <section className="rs-card">
          <p className="t-heading-s c-strong">업무 경험</p>
          <ol className="rs-timeline">
            {R.experiences.map((e) => (
              <li key={e.place + e.period}>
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

        <section className="rs-card">
          <div className="ds-stack" style={{ gap: 6 }}>
            <p className="t-body-xs c-alt">보유 서류</p>
            <div className="ds-row" style={{ gap: 6, flexWrap: "wrap" }}>
              {R.documents.length ? R.documents.map((d) => <Badge key={d} tone="lime">✓ {d}</Badge>) : <span className="t-body-s c-alt">없음</span>}
            </div>
          </div>
        </section>

        <Link to="/my/resume/edit" className="rs-edit-btn t-heading-s">
          이력서 수정하기
        </Link>
      </main>
    </Screen>
  );
}
