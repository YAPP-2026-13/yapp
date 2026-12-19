// MY 마이페이지 · 이력서 등록 완료 — Figma 80:1760
import { Link } from "@tanstack/react-router";
import { AppBar, BottomNav, Screen } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import editPencil from "../assets/icons/my-edit-pencil.svg";
import { MY_RESUME, summarize } from "../mocks/resume.ts";
import "./My.css";

// 목 데이터 (API 연결 전)
const ME = { name: MY_RESUME.name, character: "reindeer" as const, resume: { title: summarize(MY_RESUME), detail: MY_RESUME.documents.length ? `${MY_RESUME.documents.join(" · ")} 있음` : "보유 서류 없음" } };

export default function My() {
  return (
    <Screen>
      <AppBar title="마이페이지" />
      <main className="ds-body my-body">
        <section className="my-profile">
          <Link to="/my/profile-image" className="my-avatar" aria-label="프로필 이미지 꾸미기">
            <CharAvatar character={ME.character} size={64} />
            <span className="edit">
              <img src={editPencil} width={18} height={18} alt="" />
            </span>
          </Link>
          <p className="t-heading-l c-strong">{ME.name}님</p>
          <p className="t-body-s c-alt">등록한 이력서와 근무 가능 시간을 확인하세요.</p>
        </section>

        <section className="my-card" style={{ gap: 12 }}>
          <div className="ds-row" style={{ gap: 8 }}>
            <p className="t-heading-l c-strong" style={{ flex: 1 }}>내 이력서</p>
            <span className="my-status t-body-xs">등록 완료</span>
          </div>
          <div className="ds-stack" style={{ gap: 4 }}>
            <p className="t-heading-s c-normal">{ME.resume.title}</p>
            <p className="t-body-s c-alt">{ME.resume.detail}</p>
          </div>
          {/* Figma 링크는 S01B로 되어 있음 → 내 이력서 상세(80:1764)로 연결 */}
          <Link to="/my/resume" className="my-outline-btn t-heading-s">
            내 이력서 보기
          </Link>
        </section>

        <section className="my-card" style={{ gap: 8 }}>
          <p className="t-heading-s c-normal">근무 가능 시간</p>
          <p className="t-body-s c-alt">일할 수 있는 시간과 희망 근무 조건을 등록하세요.</p>
          <Link to="/availability" className="my-outline-btn t-heading-s">
            근무 가능 시간 등록
          </Link>
        </section>
      </main>
      <BottomNav active="my" />
    </Screen>
  );
}
