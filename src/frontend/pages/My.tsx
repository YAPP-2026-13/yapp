// 마이 — Figma에 아직 디자인 없음. ds 컴포넌트로 만든 임시 화면 (API 연결 전: 목 데이터)
import { Link } from "@tanstack/react-router";
import { AppBar, Badge, BottomNav, Card, Icon, Screen } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import "./My.css";

const MENU = [
  { group: "대타 근무", items: [
    { label: "근무 가능 시간 등록", to: "/availability" },
    { label: "프로필 이미지 꾸미기", to: "/my/profile-image" },
  ] },
  { group: "거래", items: [
    { label: "내 거래", to: "/deals" },
    { label: "채팅", to: "/chat" },
  ] },
  { group: "계정", items: [
    { label: "로그아웃", to: "/login" },
    { label: "전체 화면 모음 (개발용)", to: "/screens" },
  ] },
];

export default function My() {
  return (
    <Screen bg="alt">
      <AppBar title="마이" />
      <main className="ds-body">
        <Card gap={16}>
          <div className="ds-row" style={{ gap: 14 }}>
            <Link to="/my/profile-image" className="my-avatar" aria-label="프로필 이미지 꾸미기">
              <CharAvatar character="santa" size={64} />
              <span className="edit">✎</span>
            </Link>
            <div className="ds-stack" style={{ gap: 4, flex: 1 }}>
              <p className="t-heading-m c-strong">김솔로 님</p>
              <div className="ds-row" style={{ gap: 6 }}>
                <Badge tone="lime">대타 근무자</Badge>
                <span className="t-body-xs c-alt">성수동 · 카페</span>
              </div>
            </div>
          </div>
          <div className="my-stats">
            <div><b className="t-heading-m">3</b><span className="t-label-xs-md">완료한 대타</span></div>
            <div><b className="t-heading-m">1</b><span className="t-label-xs-md">진행 중</span></div>
            <div><b className="t-heading-m c-primary">285,000</b><span className="t-label-xs-md">받은 보상(원)</span></div>
          </div>
        </Card>

        {MENU.map((m) => (
          <section key={m.group} className="ds-stack" style={{ gap: 8 }}>
            <h2 className="t-label-xs-md c-alt" style={{ paddingLeft: 4 }}>{m.group}</h2>
            <Card gap={0} className="my-menu">
              {m.items.map((it) => (
                <Link key={it.to} to={it.to} className="my-item t-body-s c-strong">
                  {it.label}
                  <Icon name="chevron-right" size={18} />
                </Link>
              ))}
            </Card>
          </section>
        ))}
      </main>
      <BottomNav active="my" />
    </Screen>
  );
}
