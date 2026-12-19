// S04 대타 등록 · A01 경매 조건 설정 — Figma 35:254
// POST /shifts → 지원자 목록(S07)으로. 목 모드면 서버 없이 r1 지원자 목록으로.
import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Body, Button, ChipGroup, CtaBar, Field, Icon, Input, MapView, Screen, SectionDivider, ToggleRow } from "../ds/index.ts";
import { api, type CreateShiftInput } from "../lib/api.ts";
import { SEONGSU_STATION, searchPlaces, type LatLng, type Place } from "../lib/geo.ts";
import { digits, fromLocalInput, parseBreak, parseTime, toLocalInput, won } from "../lib/format.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction } from "../lib/query.ts";
import snowmanGreeting from "../assets/img/s04-snowman-greeting.png";
import "./S04.css";

const CATEGORIES = ["카페", "음식점", "판매", "행사", "기타"];
const REQUIRED = ["storeName", "address", "start", "end", "breakTime", "tasks", "requiredExperience", "basePay", "extraPay", "auctionDeadline", "confirmBy"] as const;

/** 기본 마감·확정 기한: 12/24 22:00 · 12/25 08:00 (이미 지났으면 지금부터 3시간·13시간 뒤) */
function defaultTimes() {
  const now = Date.now();
  let deadline = new Date("2026-12-24T22:00:00");
  let confirmBy = new Date("2026-12-25T08:00:00");
  if (deadline.getTime() < now + 3_600_000) {
    deadline = new Date(now + 3 * 3_600_000);
    confirmBy = new Date(now + 13 * 3_600_000);
  }
  return { deadline: toLocalInput(deadline), confirmBy: toLocalInput(confirmBy) };
}

/** "서울 성동구 성수이로 00" → "성수동"처럼 동네 한 단어 (없으면 구) */
const regionOf = (address: string) => {
  const parts = address.trim().split(/\s+/);
  return parts.find((p) => /동$/.test(p)) ?? parts.find((p) => /(구|군|시)$/.test(p) && !/^서울/.test(p)) ?? parts[0] ?? "";
};

const money = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
  const n = digits(e.target.value);
  set(n ? won(n) : "");
};

export default function S04() {
  const navigate = useNavigate();
  const [category, setCategory] = useState(["카페"]);
  // 목 모드는 Figma처럼 빈 칸(플레이스홀더)으로 보여 준다
  const M = isMock();
  const times = useState(() => (M ? { deadline: "", confirmBy: "" } : defaultTimes()))[0];
  const [f, setF] = useState({
    storeName: "",
    address: "",
    date: M ? "" : "2026-12-25",
    start: "",
    end: "",
    breakTime: "",
    tasks: "",
    requiredExperience: "",
    basePay: "",
    extraPay: "",
    maxExtra: "",
    auctionDeadline: times.deadline,
    confirmBy: times.confirmBy,
    notes: "",
  });
  const [negotiable, setNegotiable] = useState(true);
  const [earlyConfirm, setEarlyConfirm] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const setVal = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  // 라벨에 "(선택)"이 없는 입력은 모두 필수 — 다 채우기 전엔 등록 버튼을 끈다 (근무 일자는 자동 지정)
  const ready = category.length > 0 && REQUIRED.every((k) => f[k].trim());

  // ── 위치: Nominatim 검색(버튼·Enter, 600ms 디바운스) → 결과 고르기 → 지도 탭·핀 끌기로 다듬기
  const [spot, setSpot] = useState<LatLng | null>(null);
  const [pickedRegion, setPickedRegion] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const search = () => {
    const query = f.address.trim();
    if (!query) return setSearchError("주소나 가게 이름을 입력해 주세요.");
    if (debounce.current) clearTimeout(debounce.current);
    setSearching(true);
    setSearchError(null);
    debounce.current = setTimeout(async () => {
      try {
        const found = await searchPlaces(query);
        setPlaces(found);
        if (!found.length) setSearchError("검색 결과가 없어요. 도로명이나 역 이름으로 찾아 보세요.");
      } catch (e) {
        setSearchError(e instanceof Error ? e.message : "주소를 찾지 못했어요. 다시 검색해 주세요.");
      } finally {
        setSearching(false);
      }
    }, 600);
  };
  const pick = (p: Place) => {
    setSpot({ lat: p.lat, lng: p.lng });
    setPickedRegion(p.region);
    setF((prev) => ({ ...prev, address: p.address, storeName: prev.storeName || p.name || "" }));
    setPlaces(null);
    setSearchError(null);
  };
  const moveSpot = (lat: number, lng: number) => setSpot({ lat, lng });

  // 처음 쓰는 사람·시연용: 한 번에 예시 값으로 채운다 (성수동 카페, 12/25 10~18시)
  const fillExample = () => {
    setF((p) => ({
      ...p,
      storeName: "카페 소복 성수점",
      address: "서울 성동구 성수이로 88",
      start: "10:00",
      end: "18:00",
      breakTime: "1시간",
      tasks: "음료 제조, 포스 계산, 마감 청소",
      requiredExperience: "카페 6개월 이상",
      basePay: won(75_000),
      extraPay: won(20_000),
      maxExtra: won(35_000),
      notes: "검정 상의, 보건증 지참",
      // 목 모드처럼 날짜·기한이 비어 있으면 기본값을 넣어 등록 버튼이 켜지게
      date: p.date || "2026-12-25",
      auctionDeadline: p.auctionDeadline || defaultTimes().deadline,
      confirmBy: p.confirmBy || defaultTimes().confirmBy,
    }));
    setCategory(["카페"]);
    setSpot({ lat: 37.5446, lng: 127.0557 });
    setPickedRegion("성수동");
  };

  // 기본 급여 안내: 최저시급 × 휴게 뺀 근무 시간 (서버도 이 기준으로 막는다)
  const MIN_WAGE = 10_320;
  const workMinutes = (() => {
    const s = parseTime(f.start), e = parseTime(f.end);
    if (!s || !e) return 0;
    const [sh, sm] = s.split(":").map(Number), [eh, em] = e.split(":").map(Number);
    let m = eh * 60 + em - (sh * 60 + sm);
    if (m <= 0) m += 24 * 60;
    return Math.max(0, m - parseBreak(f.breakTime));
  })();
  const minBase = Math.ceil((MIN_WAGE * workMinutes) / 60);
  const baseLow = workMinutes > 0 && !!f.basePay && digits(f.basePay) < minBase;

  const submit = useAction(async () => {
    if (isMock()) return navigate({ to: "/shifts/r1/applicants" });
    const startTime = parseTime(f.start);
    const endTime = parseTime(f.end);
    if (!f.storeName.trim()) throw new Error("사업장명을 입력해 주세요.");
    if (!f.address.trim()) throw new Error("위치를 입력해 주세요.");
    if (!startTime || !endTime) throw new Error("시작·종료 시간을 10:00처럼 입력해 주세요.");
    if (!f.basePay || !f.extraPay) throw new Error("기본 급여와 추가 보상을 입력해 주세요.");
    const input: CreateShiftInput = {
      storeName: f.storeName.trim(),
      address: f.address.trim(),
      region: pickedRegion || regionOf(f.address),
      category: category[0] as CreateShiftInput["category"],
      date: f.date,
      startTime,
      endTime,
      breakMinutes: parseBreak(f.breakTime),
      tasks: f.tasks.trim() || null,
      requiredExperience: f.requiredExperience.trim() || null,
      basePay: digits(f.basePay),
      extraPay: digits(f.extraPay),
      maxExtra: f.maxExtra ? digits(f.maxExtra) : null,
      negotiable,
      auctionDeadline: fromLocalInput(f.auctionDeadline),
      confirmBy: fromLocalInput(f.confirmBy),
      earlyConfirm,
      notes: f.notes.trim() || null,
      lat: spot?.lat ?? null,
      lng: spot?.lng ?? null,
    };
    const shift = await api.createShift(input);
    navigate({ to: `/shifts/${shift.id}/applicants` });
  });

  return (
    <Screen>
      <AppBar title="대타 구하기" back />
      <Body gap={24}>
        <div className="s04-intro">
          <span className="s04-snowman">
            <img src={snowmanGreeting} alt="" />
          </span>
          <div className="ds-stack" style={{ gap: 4 }}>
            <p className="t-heading-l c-strong">크리스마스에 대신 일해 줄 사람을 찾아요</p>
            <p className="t-body-s c-alt">근무 조건을 올리면 지원을 받을 수 있어요.</p>
          </div>
        </div>
        <button type="button" className="s04-example" onClick={fillExample}>
          <Icon name="lightning" size={18} />
          <span className="ds-stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
            <span className="t-label-m c-strong">처음이라면 예시로 채워 보세요</span>
            <span className="t-body-xs c-alt">성수동 카페 12/25 10~18시 조건이 한 번에 들어가요. 고쳐서 올려도 돼요.</span>
          </span>
          <span className="t-label-s s04-example-go">채우기</span>
        </button>

        <Input label="사업장명" placeholder="예) 카페 소복 성수점" value={f.storeName} onChange={set("storeName")} />
        <div className="s04-location">
          <Input
            label="위치"
            placeholder="주소·가게 검색 (예: 성수동 카페)"
            suffix={searching ? "검색 중" : "검색"}
            onSuffixClick={search}
            enterKeyHint="search"
            value={f.address}
            onChange={set("address")}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                search();
              }
            }}
          />
          {searchError && <p className="t-body-xs c-primary">{searchError}</p>}
          {places && places.length > 0 && (
            <ul className="s04-places">
              {places.map((p) => (
                <li key={`${p.lat},${p.lng},${p.label}`}>
                  <button type="button" onClick={() => pick(p)}>
                    <Icon name="location-filled" size={18} />
                    <span className="ds-stack" style={{ gap: 2, minWidth: 0 }}>
                      <span className="t-body-s c-strong">{p.name ?? p.address}</span>
                      <span className="t-body-xs c-alt s04-place-sub">{p.label}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <MapView
            center={spot ?? SEONGSU_STATION}
            zoom={spot ? 17 : 15}
            height={200}
            onMapClick={moveSpot}
            markers={spot ? [{ id: "spot", lat: spot.lat, lng: spot.lng, label: f.storeName.trim() || "여기", draggable: true, onMove: moveSpot }] : []}
          />
          <p className="t-body-xs c-alt">{spot ? "지도를 누르거나 핀을 끌어서 위치를 고칠 수 있어요." : "검색하거나 지도를 눌러 가게 위치를 정해요."}</p>
        </div>

        <Field label="업종">
          <ChipGroup options={CATEGORIES} value={category} onChange={setCategory} />
        </Field>

        <Input label="근무 일자" placeholder="12월 25일 (금), 자동 지정" type={M ? undefined : "date"} value={f.date} onChange={set("date")} />
        <div className="s04-row">
          <Input label="시작" placeholder="10:00" value={f.start} onChange={set("start")} />
          <Input label="종료" placeholder="18:00" value={f.end} onChange={set("end")} />
        </div>
        <Input label="휴게시간" placeholder="1시간" value={f.breakTime} onChange={set("breakTime")} />
        <Input label="업무 내용" placeholder="예) 음료 제조, 포스 계산, 마감 청소" value={f.tasks} onChange={set("tasks")} />
        <Input label="필요한 경력" placeholder="예) 카페 6개월 이상" value={f.requiredExperience} onChange={set("requiredExperience")} />

        <SectionDivider />

        <section className="s04-auction">
          <div className="ds-stack" style={{ gap: 4 }}>
            <h2 className="t-heading-m c-strong">추가 보상을 얼마로 정할까요?</h2>
            <p className="t-body-xs c-alt">추가 보상은 내가 내요. 지원자가 금액을 다시 제안할 수 있어요.</p>
          </div>
          <Input label="기본 급여 (사장님 지급)" placeholder="75,000" suffix="원" inputMode="numeric" value={f.basePay} onChange={money(setVal("basePay"))} />
          {/* PRD 4.3: 사업주와 협의되지 않은 급여는 확정 정보로 표시하지 않는다는 안내는 항상 보인다 */}
          <p className="t-body-xs c-alt">사장님과 정한 급여만 확정 정보로 보여요.</p>
          {workMinutes > 0 && (
            <p className={`t-body-xs ${baseLow ? "c-primary" : "c-alt"}`}>
              {`최저시급 ${won(MIN_WAGE)}원 × ${+(workMinutes / 60).toFixed(1)}시간(휴게 제외) = ${won(minBase)}원 이상으로 정해 주세요.`}
            </p>
          )}
          <Input label="추가 보상 (내가 지급, 필수)" placeholder="20,000" suffix="원" inputMode="numeric" value={f.extraPay} onChange={money(setVal("extraPay"))} />
          <p className="t-body-xs c-alt">크리스마스 당일·급한 근무일수록 높이면 지원자가 빨리 와요.</p>
          <Input label="최대 추가 보상 (선택)" placeholder="35,000" suffix="원" inputMode="numeric" value={f.maxExtra} onChange={money(setVal("maxExtra"))} />
          <div className="s04-hint">
            <Icon name="lock" size={18} />
            <p className="t-body-xs c-alt">지원자에게는 보이지 않아요.</p>
          </div>
          <ToggleRow label="보상 협상 가능" description="지원자가 금액을 다시 제안할 수 있어요" on={negotiable} onChange={setNegotiable} />
          <Input label="경매 마감 시간" placeholder="12월 24일 (목) 22:00" type={M ? undefined : "datetime-local"} value={f.auctionDeadline} onChange={set("auctionDeadline")} />
          <p className="t-body-xs c-alt">마감하면 새 지원과 보상 변경을 받지 않아요.<br />받은 제안 중에서는 계속 고를 수 있어요.</p>
          <Input label="근무 확정 기한" placeholder="12월 25일 (금) 08:00" type={M ? undefined : "datetime-local"} value={f.confirmBy} onChange={set("confirmBy")} />
          <p className="t-body-xs c-alt">이때까지 승인과 최종 확정이 안 되면 거래가 만료돼요.</p>
          <ToggleRow label="마감 전 확정 가능 (선택)" description="승인과 양쪽 동의가 끝나면 마감 전에 경매를 끝내요" on={earlyConfirm} onChange={setEarlyConfirm} />
        </section>

        <SectionDivider />

        <Input label="기타 (선택)" placeholder="복장, 준비물, 유의사항" value={f.notes} onChange={set("notes")} />
      </Body>
      <CtaBar hint={submit.error ?? undefined}>
        <Button disabled={!ready || submit.pending} onClick={() => submit.run()}>
          {submit.pending ? "등록 중…" : "대타 경매 시작하기"}
        </Button>
      </CtaBar>
    </Screen>
  );
}
