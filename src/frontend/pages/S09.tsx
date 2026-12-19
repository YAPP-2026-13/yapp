// S09 승인 링크 공유 — Figma 36:535
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, InfoRow, Meta, Screen } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import { Pending } from "./_pending.tsx";
import soloIcon from "../assets/icons/solo.svg";
import paperPlaneIcon from "../assets/icons/paper-plane.svg";
import confirmIcon from "../assets/icons/confirm.svg";
import linkIcon from "../assets/icons/s09-link.svg";
import linkButtonIcon from "../assets/icons/s09-link-button.svg";
import kakaoIcon from "../assets/icons/chat-bubble-filled.svg";
import smsIcon from "../assets/icons/chat-filled.svg";
import "./S09.css";

// 현재 승인 링크(GET), 없으면 새로 만든다(POST). approval:<id> 로 승인 대기 수를 갱신한다.

export default function S09() {
  const navigate = useNavigate();
  const { shiftId = "r1" } = useParams({ strict: false }) as { shiftId?: string };
  const [copied, setCopied] = useState(false);
  const q = useQuery(() => api.share(shiftId), [shiftId]);
  useTopic(useMe().me ? `approval:${shiftId}` : null, () => q.reload());
  const v = q.data;
  if (!v) return <Pending q={q} title="사장님 승인 요청" />;
  const LINK = v.link;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(v.url);
    } catch {
      // 클립보드 권한이 없어도 화면 상태만 바꾼다
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Screen>
      <AppBar title="사장님 승인 요청" back />
      <Body gap={24}>
        <div className="s09-flow">
          <Step icon={soloIcon} label="대타 요청자" />
          <Connector />
          <Step icon={paperPlaneIcon} label="링크 보내기" current />
          <Connector />
          <Step icon={confirmIcon} label="사장님 승인" />
        </div>

        <div className="ds-stack" style={{ gap: 6 }}>
          <p className="t-heading-l c-strong">사장님에게 대타 승인을 받아볼까요?</p>
          <p className="t-body-s c-alt">앱 설치 없이 지원자를 확인하고 여러 명을 승인할 수 있어요.</p>
        </div>

        <div className="s09-link">
          <img src={linkIcon} width={20} height={20} alt="" />
          <p className="t-body-s c-strong">{LINK}</p>
          <Button variant="secondary" block={false} className="s09-copy" onClick={copy}>
            {copied ? "복사했어요" : "복사"}
          </Button>
        </div>

        <div className="s09-share">
          <ShareButton tone="kakao" icon={kakaoIcon} label="카카오톡" onClick={copy} />
          <ShareButton tone="sms" icon={smsIcon} label="문자" href={`sms:?&body=${encodeURIComponent(`사장님, 대타 승인을 부탁드려요. ${v.url}`)}`} />
          <ShareButton tone="link" icon={linkButtonIcon} label={copied ? "복사했어요" : "링크 복사"} onClick={copy} />
        </div>

        <section className="s09-info">
          <p className="t-heading-s c-strong">사장님이 확인할 정보</p>
          <InfoRow label="근무 정보" value="일시, 업무, 기본 급여" />
          <InfoRow label="지원자" value={<Meta items={[`${v.applicantCount}명`, "이름 일부, 경력, 적합도"]} className="t-body-s c-strong" />} />
          <InfoRow label="비공개" value="연락처, 추가 보상 금액" />
        </section>

        <div className="s09-status">
          <span className="ds-badge t-label-xs-md s09-badge">승인 대기 {v.pendingCount}명</span>
          <p className="t-body-xs c-alt">링크는 {v.validUntil}까지 쓸 수 있어요</p>
        </div>
      </Body>
      <CtaBar hint="새 지원자가 생기면 같은 링크에 자동으로 추가돼요">
        <Button onClick={() => navigate({ to: `/shifts/${shiftId}/select` })}>승인 결과 확인하기</Button>
      </CtaBar>
    </Screen>
  );
}

function Step({ icon, label, current = false }: { icon: string; label: string; current?: boolean }) {
  return (
    <div className="s09-step">
      <span className={current ? "badge current" : "badge"}>
        <img src={icon} width={32} height={32} alt="" />
      </span>
      <span className={current ? "t-label-xs-md c-strong s09-semibold" : "t-label-xs-md c-alt"}>{label}</span>
    </div>
  );
}

function Connector() {
  return (
    <span className="s09-connector" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

/** WF/Icon Button (Large 52) + 라벨 */
function ShareButton({ tone, icon, label, onClick, href }: { tone: "kakao" | "sms" | "link"; icon: string; label: string; onClick?: () => void; href?: string }) {
  const inner = (
    <>
      <span className={`circle ${tone}`}>
        <img src={icon} width={24} height={24} alt="" />
      </span>
      <span className="t-body-xs c-neutral">{label}</span>
    </>
  );
  return href ? (
    <a className="s09-share-btn" href={href}>
      {inner}
    </a>
  ) : (
    <button type="button" className="s09-share-btn" onClick={onClick}>
      {inner}
    </button>
  );
}
