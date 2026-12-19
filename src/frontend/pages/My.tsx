// MY 마이페이지 · 이력서 등록 완료 — Figma 80:1760
// 위쪽 토글로 역할을 바꾼다 (PATCH /auth/me/role): 대타 하기(근무자) ⇄ 대타 구하기(요청자).
// 근무자: 내 이력서·근무 가능 시간 카드 / 요청자: 내가 올린 대타 목록.
import { Link, useNavigate } from "@tanstack/react-router";
import { AppBar, BottomNav, Button, Empty, ErrorBox, Loading, Screen, Segmented } from "../ds/index.ts";
import { api, toCharacter } from "../lib/api.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { homeOf, logout, switchRole, useMe, type Role } from "../lib/session.ts";
import { summarize } from "../mocks/resume.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import editPencil from "../assets/icons/my-edit-pencil.svg";
import "./My.css";

const ROLE_LABEL = { requester: "대타 구하기", worker: "대타 하기" } as const;
type RoleLabel = (typeof ROLE_LABEL)[Role];

export default function My() {
  const navigate = useNavigate();
  const { me, loaded } = useMe();
  const role: Role = me?.role ?? "worker";
  const toggle = useAction(async (next: Role) => {
    if (next === role) return;
    const updated = await switchRole(next);
    navigate({ to: homeOf(updated.role), replace: true });
  });

  if (!me) {
    return (
      <Screen>
        <AppBar title="마이페이지" />
        <main className="ds-body my-body">
          {!loaded ? (
            <Loading />
          ) : (
            <Empty
              title="로그인이 필요해요"
              description="로그인하면 내 이력서와 거래를 볼 수 있어요."
              action={<Button onClick={() => navigate({ to: "/login", search: { next: "/my" } as never })}>로그인</Button>}
            />
          )}
        </main>
        <BottomNav active="my" />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppBar title="마이페이지" />
      <main className="ds-body my-body">
        <section className="my-profile">
          <Link to="/my/profile-image" className="my-avatar" aria-label="프로필 이미지 꾸미기">
            <CharAvatar character={toCharacter(me.character)} size={64} />
            <span className="edit">
              <img src={editPencil} width={18} height={18} alt="" />
            </span>
          </Link>
          <p className="t-heading-l c-strong">{me.name} 님</p>
          <p className="t-body-s c-alt">{role === "worker" ? "등록한 이력서와 근무 가능 시간을 볼 수 있어요." : "내가 올린 대타와 지원자를 볼 수 있어요."}</p>
        </section>

        <div className="ds-stack" style={{ gap: 6 }}>
          <Segmented<RoleLabel>
            options={[ROLE_LABEL.requester, ROLE_LABEL.worker]}
            value={ROLE_LABEL[role]}
            onChange={(v) => !toggle.pending && toggle.run(v === ROLE_LABEL.worker ? "worker" : "requester")}
          />
          {toggle.error && <p className="t-body-xs c-primary">{toggle.error}</p>}
        </div>

        {role === "worker" ? <WorkerCards /> : <RequesterCards />}

        <Button
          variant="text"
          onClick={async () => {
            await logout();
            navigate({ to: "/login", replace: true });
          }}
        >
          로그아웃
        </Button>
      </main>
      <BottomNav active="my" />
    </Screen>
  );
}

function WorkerCards() {
  const q = useQuery(() => api.myResume(), []);
  const r = q.data;
  return (
    <>
      <section className="my-card" style={{ gap: 12 }}>
        <div className="ds-row" style={{ gap: 8 }}>
          <p className="t-heading-l c-strong" style={{ flex: 1 }}>
            내 이력서
          </p>
          {r && <span className="my-status t-body-xs">등록했어요</span>}
        </div>
        {q.error ? (
          <ErrorBox message={q.error.message} onRetry={q.reload} />
        ) : r === undefined ? (
          <Loading />
        ) : r ? (
          <>
            <div className="ds-stack" style={{ gap: 4 }}>
              <p className="t-heading-s c-normal">{summarize(r)}</p>
              <p className="t-body-s c-alt">{r.documents.length ? `${r.documents.join(" · ")} 있음` : "보유 서류 없음"}</p>
            </div>
            {/* Figma 링크는 S01B로 되어 있음 → 내 이력서 상세(80:1764)로 연결 */}
            <Link to="/my/resume" className="my-outline-btn t-heading-s">
              내 이력서 보기
            </Link>
          </>
        ) : (
          <>
            <p className="t-body-s c-alt">이력서를 등록하면 대타에 지원하고 직접 제안도 받을 수 있어요.</p>
            <Link to="/my/resume/new" className="my-outline-btn t-heading-s">
              이력서 등록하기
            </Link>
          </>
        )}
      </section>

      <section className="my-card" style={{ gap: 8 }}>
        <p className="t-heading-s c-normal">근무 가능 시간</p>
        <p className="t-body-s c-alt">일할 수 있는 시간과 원하는 조건을 등록해 주세요.</p>
        <Link to="/availability" className="my-outline-btn t-heading-s">
          가능 시간 등록하기
        </Link>
      </section>
    </>
  );
}

function RequesterCards() {
  const q = useQuery(() => api.myShifts(), []);
  return (
    <section className="my-card" style={{ gap: 12 }}>
      <p className="t-heading-l c-strong">내가 올린 대타</p>
      {q.error ? (
        <ErrorBox message={q.error.message} onRetry={q.reload} />
      ) : !q.data ? (
        <Loading />
      ) : q.data.length === 0 ? (
        <p className="t-body-s c-alt">아직 올린 대타가 없어요.</p>
      ) : (
        q.data.map((s) => (
          <Link key={s.id} to={`/shifts/${s.id}/applicants`} className="ds-row" style={{ gap: 8 }}>
            <span className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <span className="t-heading-s c-strong">{s.store}</span>
              <span className="t-body-xs c-alt">
                {s.time} · {s.applicants}
              </span>
            </span>
            <span className="my-status t-body-xs">{s.status}</span>
          </Link>
        ))
      )}
      <Link to="/shifts/new" className="my-outline-btn t-heading-s">
        대타 구하기
      </Link>
    </section>
  );
}
