// RS2 내 이력서 상세 — Figma 80:1764
import { Link } from "@tanstack/react-router";
import { AppBar, Screen } from "../ds/index.ts";
import "./RS.css";

// 목 데이터 (API 연결 전)
const RESUME = { name: "김하린", rows: [
  { label: "근무 분야", value: "카페" },
  { label: "업무 경험", value: "카페 바리스타 2년" },
  { label: "보유 서류", value: "보건증 있음" },
] };

export default function RS2() {
  return (
    <Screen>
      <AppBar title="내 이력서" back />
      <main className="ds-body rs-body">
        <div className="ds-stack" style={{ gap: 6 }}>
          <h1 className="t-heading-l c-strong">{RESUME.name}</h1>
          <p className="t-body-s c-alt">등록한 이력서</p>
        </div>
        <section className="rs-card">
          {RESUME.rows.map((r) => (
            <div key={r.label} className="ds-stack" style={{ gap: 4 }}>
              <p className="t-body-xs c-alt">{r.label}</p>
              <p className="t-body-s c-normal">{r.value}</p>
            </div>
          ))}
        </section>
        <Link to="/my/resume/edit" className="rs-edit-btn t-heading-s">
          이력서 수정하기
        </Link>
      </main>
    </Screen>
  );
}
