// S04 대타 등록 · A01 경매 조건 설정 — Figma 35:254
import { useState, type ChangeEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Body, Button, ChipGroup, CtaBar, Field, Icon, Input, Screen, SectionDivider, ToggleRow } from "../ds/index.ts";
import snowmanGreeting from "../assets/img/s04-snowman-greeting.png";
import "./S04.css";

const CATEGORIES = ["카페", "음식점", "판매", "행사", "기타"];

// 라벨에 "(선택)"이 없는 입력은 모두 필수. 근무 일자는 자동 지정이라 뺀다
const REQUIRED = ["store", "place", "start", "end", "rest", "task", "career", "basePay", "extraPay", "auctionEnd", "confirmBy"] as const;
type RequiredKey = (typeof REQUIRED)[number];

export default function S04() {
  const navigate = useNavigate();
  const [category, setCategory] = useState(["카페"]);
  const [form, setForm] = useState<Partial<Record<RequiredKey, string>>>({});
  const ready = category.length > 0 && REQUIRED.every((key) => form[key]?.trim());

  const set = (key: RequiredKey, value: string) => setForm((prev) => ({ ...prev, [key]: value }));
  const text = (key: RequiredKey) => ({ value: form[key] ?? "", onChange: (e: ChangeEvent<HTMLInputElement>) => set(key, e.target.value) });
  const money = (key: RequiredKey) => ({
    value: form[key] ?? "",
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const n = Number(e.target.value.replace(/[^0-9]/g, ""));
      set(key, n ? n.toLocaleString("ko-KR") : "");
    },
  });

  return (
    <Screen>
      <AppBar title="대타 등록" back />
      <Body gap={24}>
        <div className="s04-intro">
          <span className="s04-snowman">
            <img src={snowmanGreeting} alt="" />
          </span>
          <div className="ds-stack" style={{ gap: 4 }}>
            <p className="t-heading-l c-strong">크리스마스에 대신 일해 줄 사람을 찾아요</p>
            <p className="t-body-s c-alt">근무 조건을 등록하면 대타 지원을 받을 수 있어요.</p>
          </div>
        </div>

        <Input label="사업장명" {...text("store")} placeholder="예) 카페 소복 성수점" />
        <Input label="위치" {...text("place")} placeholder="주소 검색" suffix="검색" onSuffixClick={() => {}} />

        <Field label="업종">
          <ChipGroup options={CATEGORIES} value={category} onChange={setCategory} />
        </Field>

        <Input label="근무 일자" placeholder="12월 25일 (금), 자동 지정" />
        <div className="s04-row">
          <Input label="시작" {...text("start")} placeholder="10:00" />
          <Input label="종료" {...text("end")} placeholder="18:00" />
        </div>
        <Input label="휴게시간" {...text("rest")} placeholder="1시간" />
        <Input label="업무 내용" {...text("task")} placeholder="예) 음료 제조, 포스 계산, 마감 청소" />
        <Input label="필요한 경력" {...text("career")} placeholder="예) 카페 6개월 이상" />

        <SectionDivider />

        <section className="s04-auction">
          <div className="ds-stack" style={{ gap: 4 }}>
            <h2 className="t-heading-m c-strong">추가 보상을 얼마로 정할까요?</h2>
            <p className="t-body-xs c-alt">기본 급여는 사장님이, 추가 보상은 내가 부담해요. 지원자는 추가 보상만 다시 제안할 수 있어요.</p>
          </div>
          <Input label="기본 급여 (사장님 지급)" {...money("basePay")} placeholder="75,000" suffix="원" inputMode="numeric" />
          <p className="t-body-xs c-alt">사장님과 협의되지 않은 급여는 확정 정보로 표시되지 않아요.</p>
          <Input label="추가 보상 (내가 지급, 필수)" {...money("extraPay")} placeholder="20,000" suffix="원" inputMode="numeric" />
          <Input label="최대 추가 보상 (선택)" placeholder="35,000" suffix="원" inputMode="numeric" />
          <div className="s04-hint">
            <Icon name="lock" size={18} />
            <p className="t-body-xs c-alt">지원자에게는 공개되지 않아요.</p>
          </div>
          <ToggleRow label="보상 협상 가능" description="지원자가 금액을 다시 제안할 수 있어요" defaultOn />
          <Input label="경매 마감 시간" {...text("auctionEnd")} placeholder="12월 24일 (목) 22:00" />
          <p className="t-body-xs c-alt">마감 후엔 새 지원과 보상 변경이 멈춰요. 받은 제안 중에선 계속 고를 수 있어요.</p>
          <Input label="근무 확정 기한" {...text("confirmBy")} placeholder="12월 25일 (금) 08:00" />
          <p className="t-body-xs c-alt">이때까지 사장님 승인과 최종 확정이 끝나지 않으면 거래가 만료돼요.</p>
          <ToggleRow label="마감 전 확정 가능 (선택)" description="사장님 승인과 양측 동의가 끝나면 마감 전에 경매를 끝내요" />
        </section>

        <SectionDivider />

        <Input label="기타 (선택)" placeholder="복장, 준비물, 유의사항" />
      </Body>
      <CtaBar>
        <Button disabled={!ready} onClick={() => navigate({ to: "/shifts/r1/applicants" })}>대타 경매 등록하기</Button>
      </CtaBar>
    </Screen>
  );
}
