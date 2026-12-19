# SOLO EXCHANGE: 선행기술·경쟁 서비스 조사와 차별점·트레이드오프

작성 2026-12-19 · 해커톤 제출용 · 기준 문서 `docs/PRD.md` v0.1

조사는 웹 검색(standard)과 일부 원문 열람으로 30분 안에 했다. 출처에서 직접 확인한 것만 사실로 적었고, 확인하지 못한 것은 "미확인"으로 표시했다. 업체 블로그와 경쟁사 비교 글은 업체 주장으로 본다. 법률 판단이 아니고, 출시 전에는 노무사·변호사 검토가 필요하다.

---

## 0. 결론 먼저

- **기술 요소 하나하나는 새롭지 않다.** 근무 입찰, 역경매(낮은 임금 제안 경쟁), 근무 교환과 관리자 승인, 지원자 중 관리자 직접 선택은 1999~2007년 미국 특허에 이미 있다(US6587831B1, US20080046305A1). 미빈 근무에 보너스를 걸고 입찰받는 구조도 등록 특허다(US11922346B2, Payactiv).
- **조사 범위에서 찾지 못한 조합**은 다음과 같다. 우리 차별점은 이것으로 말한다.
  1. 추가 보상을 내는 쪽이 사업주가 아니라 **쉬고 싶은 동료 알바생(요청자)**이다. 사업주의 기본 급여는 고정한다.
  2. 사업주는 계정을 만들지 않고 **공유 링크로 승인**하며, 여러 명을 한 번에 승인할 수 있다.
  3. **근무자가 대기 가능 시간을 올리면 사업주들이 대기 보상을 경쟁적으로 제안**하고, 호출되지 않아도 대기 보상을 준다.
  4. 크리스마스처럼 **모두가 쉬고 싶은 날 하루에 맞춘** 거래소다.
- **가장 가까운 경쟁자**
  - 작동 방식: 간호사 근무 입찰(변동 임금 역경매)과 API Healthcare 계열 특허
  - 대기 보상: WorkWhile Standby Shift(2025-12 출시 중, 특허 출원 중)
  - 국내 시장: 급구·당근알바(단기 구인, 가격은 사업주가 정한 고정가)
  - 동료끼리 교대: 시프티·Deputy·Sling(사업주 설치형, 교대에 돈이 오가지 않음)
- **가장 큰 리스크**는 직업안정법이다. 고용계약 성립을 알선하고 수수료를 받으면 유료직업소개사업 등록 대상일 가능성이 높다. 두 번째는 대기시간이 근로시간으로 인정될 가능성이다(근로기준법 제50조 제3항). 대기 조건이 엄격할수록 대기 보상에 최저임금 하한이 걸린다.

---

## 1. 경쟁·유사 서비스

### 1.1 국내

| 서비스 | 하는 일 | 대타/교대 | 가격 협상 | 사업주 승인 | 대기 보상 | 수익 모델 | 출처 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 알바몬 | 알바 구인 게시판. 단기·급구 카테고리 | 대타 전용 기능 미확인 | 사업주가 정한 고정가 | 사업주가 채용 | 없음(미확인) | 공고 무료(하루 1건, 5일 노출) + 유료 노출·인재 추천 | [토스플레이스](https://tossplace.com/story/parttime_hiring_platforms), [App Store](https://apps.apple.com/kr/app/%EC%95%8C%EB%B0%94%EB%AA%AC-%EC%95%8C%EB%B0%94-%EC%B1%84%EC%9A%A9-%EC%A0%84%EB%AC%B8/id382535825) |
| 알바천국 | 알바몬과 비슷한 구인 게시판 | 대타 전용 기능 미확인 | 고정가 | 사업주가 채용 | 없음(미확인) | 공고 무료(일부 업종 제한) + 유료 상품 | [토스플레이스](https://tossplace.com/story/parttime_hiring_platforms), [App Store](https://apps.apple.com/kr/app/%EC%95%8C%EB%B0%94%EC%B2%9C%EA%B5%AD-%EC%9D%BC%EC%9E%98%EB%9F%AC%EB%93%A4%EC%9D%98-%ED%95%84%EC%88%98%EC%95%B1/id996325726) |
| 당근알바 | 동네 기반 알바 구인. 모범 구인자 배지, AI 수상 공고 감지 | 대타 전용 기능 미확인 | 고정가 | 사업주가 채용 | 없음 | 구인·구직 무료(블로그 근거, 공식 요금표 미확인). 약관상 **직업정보제공사업자**로 고용계약에 관여하지 않음 | [당근알바 약관](https://www.daangn.com/policy/jobs_terms), [한경 잡앤조이](https://magazine.hankyung.com/job-joy/article/202411064651d), [토스플레이스](https://tossplace.com/story/parttime_hiring_platforms) |
| 급구 | 하루·단기 알바 채용 + 근태 관리. 당일 지급 보장 홍보 | 급한 결원 대응(대타 매칭 기능 자체는 미확인) | 고정가 | 사업주가 채용 | 없음 | 사업주 월정액(직접 채용 단기 63,500원, App Store 인앱 표시) | [App Store](https://apps.apple.com/kr/app/%EA%B8%89%EA%B5%AC-%EC%95%8C%EB%B0%94%EB%A5%BC-%EC%89%BD%EA%B2%8C-%EA%B5%AC%ED%95%98%EB%8B%A4/id1024369566) |
| 알바엔젤 | 외국인 유학생 단기 알바 매칭. "급한 대타" 홍보 | 사업주 쪽 대타 구인 | 고정가(미확인) | 사업주가 채용 | 없음(미확인) | 미확인 | [App Store](https://apps.apple.com/us/app/id6474730392) |
| 시프티(Shiftee) | 사업주가 설치하는 근무표·근태 관리 | 근무일정 수정 요청 → 관리자 승인. FAQ상 **직원끼리 요청 전송 불가**. 동료 간 교환 기능 미확인 | 돈이 오가지 않음 | 관리자 승인(자동 승인 규칙 가능) | 없음 | 사업주 구독 | [수정 요청](https://shiftee.io/ko/help/article/editShiftRequest), [요청 FAQ](https://shiftee.io/ko/help/article/requestFaq), [승인권자](https://shiftee.io/ko/help/article/approversByAccessLevel) |
| 숨고 | 견적형 전문가 매칭 | 해당 없음 | **고수가 견적을 보내 경쟁**(역경매와 비슷), 고객이 직접 고름 | 해당 없음 | 없음 | 견적 발송 시 캐시 차감(고객이 열람할 때만), 전문가 멤버십 월 199,000원(2026-10 보도) | [숨고 고수](https://soomgo.com/pro), [SBS Biz](https://biz.sbs.co.kr/amp/article/20000342955) |
| 크몽 | 프리랜서 재능 마켓 | 해당 없음 | 판매자가 정한 가격 + 맞춤 견적 | 해당 없음 | 없음 | 거래액 수수료(요율 설명이 출처마다 다름) | [위키독스 비교글](https://wikidocs.net/blog/@knarchive/26221/) |

### 1.2 해외

| 서비스 | 하는 일 | 대타/교대 | 가격 협상 | 사업주 승인 | 대기 보상 | 수익 모델 | 출처 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Instawork | 시간제 인력 마켓(외식·물류·행사) | 사업주가 올린 근무를 외부 인력이 채움 | **사업주가 시급을 정함**. 청구액 = 근로자 급여 + 서비스 수수료 | 사업주가 예약 | 미확인 | 사업주 수수료(1099 또는 W-2) | [가격 안내](https://help.instawork.com/en/articles/5854747-instawork-business-pricing), [pricing](https://instawork.com/pricing) |
| Wonolo | 시간제 인력 마켓 | 외부 인력 | 시간당 청구액 + 플랫폼 수수료(요율 미확인) | 사업주 | 미확인 | 사업주 수수료 | [Wonolo 비교글(자사)](https://www.wonolo.com/blog/best-platforms-find-hourly-workers) |
| Shiftsmart | 여러 회사의 단기 근무를 근로자가 골라 맡음 | 외부 인력 | 공고 시급 고정, 일부 보너스 | 기업 | 미확인 | 기업 계약(플랫폼 수수료 + 급여, 경쟁사 글 근거라 미확인) | [How Shiftsmart works](https://help.shiftsmart.com/hc/en-us/articles/28869019931156-How-Shiftsmart-works), [gigworker 리뷰](https://gigworker.com/shiftsmart-review/) |
| ShiftPixy | 외식업 긱 인력. ShiftPixy가 고용주 역할(EOR) | 외부 인력 | 사업주가 조건·급여를 정함 | 사업주 | 미확인 | 인력·급여 대행(2017~2021 자료, 현재 상태 미확인) | [NRN](https://nrn.com/restaurant-labor/3-tools-to-working-within-the-gig-economy), [Benzinga](https://www.benzinga.com/node/15978089) |
| WorkWhile | AI 인력 관리. **Standby Shift**: 수요를 예측해 공고 전에 대기 인력을 잡음 | 외부 인력 | 미확인 | 기업 | **있음**: 예측 근무가 확정되지 않아도 대기 약속에 보상. 금액과 누가 정하는지는 미확인. 특허 출원 중 | 미확인 | [Built In SF 2025-12-04](https://www.builtinsf.com/articles/workwhile-standby-shift-rollout-20251204) |
| Deputy | 사업주 설치형 근무표 | 동료 간 교환. 관리자 승인은 켜고 끌 수 있음. 근무 넘기기(offer)는 승인 없이 알림만 | 돈이 오가지 않음 | 관리자(선택) | 없음 | 사업주 구독 | [Deputy 도움말](https://help.deputy.com/hc/en-au/articles/4688726501135), [shift swapping](https://www.deputy.com/features/shift-swapping) |
| Sling(Toast) | 사업주 설치형 근무표 | Available Shifts(같은 위치·직무 직원이 신청), 교환, 넘기기. 관리자 승인 필요할 수 있음 | 돈이 오가지 않음 | 관리자 | 없음 | 사업주 구독 | [Toast 도움말 2026-05](https://support.toasttab.com/en/article/Sling-by-Toast-Available-Shifts-Shift-Swaps-and-Shift-Offers) |
| When I Work | 사업주 설치형 근무표 | 교환·넘기기(관리자 승인). 세부 미확인 | 돈이 오가지 않음 | 관리자 | 없음 | 사업주 구독 | [Capterra 정리](https://www.capterra.com/employee-scheduling-software/trending-topics/how-can-hourly-staff-swap-shifts-and-pick-up-open-shifts-in-employee-scheduling-software/) (2차 자료) |
| Shyft / MangoApps | 근무 교환 마켓 | 직원이 못 하는 근무를 올리고 동료가 가져감, 직접 제안 | 사업주가 미빈 근무에 보너스(Shyft 블로그). 직원끼리 돈 주는 기능은 미확인 | 관리자(자동 승인 가능) | 없음 | 사업주 구독 | [Shyft 블로그](https://www.myshyft.com/blog/shift-marketplace-incentives/), [MangoApps](https://www.mangoapps.com/help/shift_marketplace_app_overview) |
| Timee(일본) | 스폿워크. 면접 없이 바로 근무, 2022년부터 직접 고용 | 외부 인력 | 사업주가 정한 고정가 | 사업주 | 없음(미확인) | 사업주가 급여의 30% 수수료 + 송금 수수료(2020 보도자료 근거, 현재 요율 미확인) | [Excite/PR TIMES 2020](https://www.excite.co.jp/news/article/Prtimes_2020-11-06-16549-158/), [all-senmonka](https://www.all-senmonka.jp/moneyizm/money/74941) |
| 간호사 근무 입찰(병원 내부 시스템, ShiftKey, CareRev 등) | 병원이 빈 근무를 올리면 자격 있는 간호사가 입찰 | 병원 내부 대체 | **변동 임금 입찰: 직전 입찰가보다 낮춰 부르는 역경매**. 정해진 인센티브 방식도 있음. CareRev는 병원이 근무별로 시급을 올리고 내림 | 병원 | 없음 | 병원 구독/수수료 | [American Nurse](https://www.myamericannurse.com/staffing-though-web-based-open-shift-bidding/), [PYMNTS 2023](https://www.pymnts.com/healthcare/2023/hospitals-adopt-gig-economy-apps-nurses-seek-flexible-hours/), [Roosevelt Institute](https://rooseveltinstitute.org/publications/uber-for-nursing/) |

간호사 입찰에서 드러난 위험(Roosevelt Institute, PYMNTS): 같은 근무·같은 시간에 사람마다 보수가 다르고, 근로자가 근무 직전 시급이 오르기를 기다리면서 병원은 근무를 채울지 불확실해진다. 우리 서비스에도 그대로 생길 수 있다(4.3절 예상 질문 참고).

---

## 2. 선행 특허

| 번호 | 제목 / 권리자 | 상태 | 핵심 | 우리와 겹치는 점 | 출처 |
| --- | --- | --- | --- | --- | --- |
| US6587831B1 | System and method for online scheduling and shift management / Workforce Logistics(현 SCHEDULEBRAIN 표시) | 1999 출원, 2003 등록, **만료(2019)** | 포인트 입찰 경매(관리자가 마감하면 최고 유효 입찰 낙찰). **역입찰**: 관리자가 최고 임금을 정하면 직원이 임금을 제안하고 최저가 낙찰, 낙찰 임금이 그 근무 급여가 됨. 근무 교환: 두 직원이 서로 요청하고 시스템이 요건 충족을 확인, **관리자 승인은 선택** | 근무 입찰, 임금 역경매, 교환과 관리자 승인 | [Google Patents](https://patents.google.com/patent/US6587831B1/en) (원문 열람) |
| US20080046305A1 | Automated auction method for staffing work shifts / 현 API Healthcare | 2007 출원, **포기(abandoned)** | 직원과 승인된 파견업체가 받을 시급을 적어 입찰. 시스템이 자격을 확인. 자동 모드는 최저 시급 낙찰, **수동 모드는 관리자가 자격·동료 궁합 등을 보고 직접 선택**. 교환 기능 포함 | "최저가 자동 낙찰 없이 직접 선택"이 이미 공개됨 | [Google Patents](https://patents.google.com/patent/US20080046305A1/en) (원문 열람) |
| US11922346B2 | System and method for shift schedule management / Payactiv | 2021 출원, 2024 등록, **유효 표시**(Google 추정) | 머신러닝으로 안 채워질 근무를 찾고, 무작위 인센티브(보너스, 근무 직후 지급)를 제시해 입찰을 받아 근무표를 조정. 교환·결근 근무 포함 | 미빈 근무에 추가 보상을 걸고 입찰받는 구조. 차이: 보상은 **사업주**가 냄 | [Google Patents](https://patents.google.com/patent/US11922346B2/en) (설명부 일부 열람, 청구항 미확인) |
| US20080275754A1 | Automated management of a mixed workforce using priority queuing of automated bid dispatch / ZURISOFT | 2008 출원, **포기** | 빈 근무 제안을 선호 순서·등급별로 보내고 먼저 수락한 사람을 배정. 가격 경쟁 없음. 빠른 응답(거절 포함)에 보상 가능 | 긴급 호출 순서(사전 계약 인력 먼저 → 일반 인력). 대기 보상은 없음 | [Google Patents](https://patents.google.com/patent/US20080275754A1/en) (원문 열람) |
| (출원 중, 번호 미확인) | WorkWhile Standby Shift | 특허 출원 중(보도) | 예측 수요로 대기 인력을 미리 잡고, 근무가 확정되지 않아도 보상 | 미호출 대기 보상. 차이: 근무자가 대기 시간을 올리고 **사업주들이 대기 보상을 경쟁적으로 제안**하는 구조는 보도에 없음 | [Built In SF](https://www.builtinsf.com/articles/workwhile-standby-shift-rollout-20251204) |

참고(제목·발췌만 봄): US7945468B1(Frontline, 대체·임시 인력 호출), US8140366B2(Frontline, 구인 주문 채우기), US7617248(AT&T, 가용성·자격 기반 업무 배정). 대기 보상 내용은 발췌에서 보이지 않았다.

**KIPRIS**: "대타·대체근무·교대 중개" 관련 국내 특허는 이번 웹 검색에서 찾지 못했다(검색에서 미발견, 없다는 뜻 아님). 검색에 걸린 KR102721044B1(구직자-기업 컬쳐핏 매칭)과 KR102769498B1(헤어 디자이너 매칭)은 관련이 없어 뺐다. 출원 전에 KIPRIS에서 G06Q 10/06·G06Q 50/10 등으로 직접 검색해야 한다.

**특허 관점 정리**: 입찰, 역경매, 직접 선택, 교환 승인은 공지 기술이라 권리로 주장하기 어렵다. 주장할 수 있는 후보는 (1) 동료 요청자가 낸 추가 보상을 예치했다가 근무 완료 시 지급하고 사업주 기본 급여는 따로 고정하는 이중 보상 구조, (2) 계정 없는 공유 링크로 여러 명을 승인하고, 조건이 바뀌면 다시 승인받는 흐름, (3) 근무자가 올린 대기 시간을 두고 사업주들이 역경매하고 미호출 시에도 정산하는 구조다. 모두 "조사 범위에서 미발견" 수준이다.

---

## 3. 법·제도 리스크

| 항목 | 확인한 내용 | 우리 서비스에 주는 영향 | 출처 |
| --- | --- | --- | --- |
| 직업안정법: 유료직업소개 vs 직업정보제공 | 직업소개는 "구인자와 구직자 간에 고용계약이 성립되도록 알선"하는 것이고, 직업정보제공은 간행물·컴퓨터통신 등으로 정보만 주는 것이다. 국내 유료직업소개는 시장·군수·구청장에게 **등록**(제19조). 요건 예: 직업상담사 자격 대표자, 전용면적 10㎡ 이상. 당근알바는 약관에서 직업정보제공사업자라 고용계약에 관여하지 않는다고 밝힘 | 우리는 지원자 선택, 사업주 승인, 예치까지 관여하고 수수료를 받는다. **유료직업소개로 볼 가능성이 높다.** 등록하지 않으려면 정보제공에 머물러야 하는데, 그러면 예치·확정 흐름을 설명하기 어렵다 | [nepla 직업안정법](https://www.nepla.ai/law/직업안정법), [광진구 안내](https://www.gwangjin.go.kr/portal/main/contents.do?menuNo=200687), [당근알바 약관](https://www.daangn.com/policy/jobs_terms) |
| 소개요금 상한 | 국내유료직업소개요금 고시(2017-22호): 구인자 요금은 3개월 미만 고용 시 그 기간 임금의 30% 이하, 구직자 요금은 약정 임금의 1% 이하(2차 자료, 고시 원문 대조 필요) | 근무자에게 수수료를 받지 않는 방침은 구직자 요금 1% 상한과 충돌하지 않는다. 사업주 수수료는 30% 안에서 정해야 한다. **요청자(동료 알바생)에게 받는 수수료가 고시상 어느 요금인지는 미확인** | [노동OK](https://www.nodong.kr/instruction/406602), [yugacrew](https://www.yugacrew.com/crewletter/job-agency-fee-helper-limit) |
| 최저임금 | 2026년 시간급 **10,320원**(전년보다 290원, 2.9% 인상, 월 2,156,880원), 업종 구분 없음. 2026-12-25 근무에는 이 금액이 적용된다. 2027년 10,700원은 블로그 한 곳 근거라 미확인 | 기본 급여는 최저임금 이상이어야 한다. 경매는 추가 보상만 다루므로 기본 급여가 최저임금 밑으로 내려갈 수 없다. 화면에서 기본 급여 입력 시 10,320원 미만이면 막는 검사가 필요하다 | [복지로](https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/news/1308402_1114.html), [Korea JoongAng Daily](https://www.koreajoongangdaily.com/news/2025-07-11/national/socialAffairs/Next-years-minimum-wage-to-rise-to-10320-won-first-decision-on-pay-by-Lee-govt/2350555) |
| 대기시간의 근로시간 인정 | 근로기준법 제50조 제3항: 사용자의 지휘·감독 아래 있는 대기시간은 근로시간으로 본다(2012 신설). 대법원 2017.12.5. 2014다74254: 자유로운 이용이 보장되지 않고 실질적으로 지휘·감독을 받으면 근로시간 | PRD 5.3의 "도착 가능 시간 15분", "대기 중 활동 제한"이 엄격할수록 대기시간이 근로시간이 된다. 그러면 **대기 보상이 대기시간 × 최저임금 이상**이어야 한다. 완화: 도착 시간 1시간 이상 선택지, 활동 제한 최소화, 대기 보상을 "호출 응답 약정료"로 설계하고 법률 검토 | [korea.legal 위키](https://korea.legal/wiki/%EB%8B%B9%EC%A7%81%C2%B7%EB%8C%80%EA%B8%B0%EC%8B%9C%EA%B0%84%EC%9D%98-%EA%B7%BC%EB%A1%9C%EC%8B%9C%EA%B0%84%EC%84%B1/), [법령정보 판례](https://www.law.go.kr/LSW/precInfoP.do?precSeq=186261) |
| 위약금 예정 금지 | 근로기준법 제20조: 근로계약 불이행에 대한 위약금·손해배상액 예정 계약 금지, 위반 약정은 무효, 사용자 500만 원 이하 벌금(제114조). 노쇼를 직접 다룬 판례·행정해석은 이번 검색에서 못 찾음 | PRD대로 **근무자 보증금·몰수는 보류**하는 것이 맞다. 노쇼는 신뢰도 점수와 대체 인력 재모집으로 대응한다 | [노동OK 용어](https://www.nodong.kr/words/406445), [lawtalk](https://www.lawtalk.co.kr/posts/166291) |
| 플랫폼 노동 최근 이슈 | 정부가 「일하는 사람 기본법」 제정과 근로자 추정제(일하면 일단 근로자로 보고 사업주가 반증) 추진. 2026-12 기준 국회 통과 소식은 검색에서 못 찾음. 플랫폼 종사자 최저보수 논의도 있음 | 근무자가 사업주와 직접 근로계약을 맺는 구조(우리 설계)는 근로자성 논란을 줄인다. 플랫폼이 근무자를 지휘하는 것처럼 보이는 기능(평점으로 근무 배제 등)은 조심한다 | [뉴시스 2026-01-20](https://www.newsis.com/view/NISX20260120_0003483028), [머니투데이 2026-09-10](https://www.mt.co.kr/economy/2026/09/10/2026090915404884079), [법률신문](https://www.lawtimes.co.kr/news/articleView.html?idxno=225837) |
| 결제 예치(에스크로) | 이번 조사 범위 밖. 실제 예치를 하려면 PG·전자금융업 관련 검토가 필요하다(미확인) | MVP는 예치 시뮬레이션만 한다(PRD 6절) | - |

---

## 4. 정리

### (a) 비교표

| 서비스 | 대타/교대 | 가격 협상 | 사업주 승인 | 대기 보상 | 시즌 특화 | 수익 모델 |
| --- | --- | --- | --- | --- | --- | --- |
| **SOLO EXCHANGE** | **동료 요청자 ↔ 외부 근무자 대타** | **추가 보상만 양방향 제안·역제안, 요청자가 직접 선택** | **공유 링크, 계정 없이 복수 승인** | **근무자 대기 시간에 사업주들이 역경매, 미호출도 지급** | **크리스마스** | 중개·긴급·대기 수수료(근무자 무료), 사업주 구독 |
| 알바몬·알바천국 | 대타 기능 미확인 | 고정가 | 사업주가 직접 채용 | 없음 | 없음 | 유료 노출 |
| 당근알바 | 미확인 | 고정가 | 사업주가 직접 채용 | 없음 | 없음 | 무료(정보제공) |
| 급구 | 급한 결원 | 고정가 | 사업주 | 없음 | 없음 | 사업주 월정액 |
| 시프티 | 수정 요청 → 관리자 | 없음 | 사업주 계정 | 없음 | 없음 | 구독 |
| Deputy·Sling·When I Work | 동료 교환·넘기기 | 없음 | 관리자(선택) | 없음 | 없음 | 구독 |
| Shyft·MangoApps | 교환 마켓 | 사업주 보너스 | 관리자 | 없음 | 없음 | 구독 |
| Instawork·Wonolo·Shiftsmart | 외부 인력 | 사업주 고정가 | 사업주 | 미확인 | 없음(성수기 대응 홍보는 있음, 미확인) | 사업주 수수료 |
| WorkWhile | 외부 인력 | 미확인 | 기업 | **있음(Standby Shift)** | 없음 | 미확인 |
| Timee | 외부 인력 | 고정가 | 사업주 | 없음(미확인) | 없음 | 사업주 30%(2020) |
| 간호사 입찰 | 병원 내부 | **임금 역경매** 또는 정액 인센티브 | 병원 | 없음 | 없음 | 구독/수수료 |
| 숨고 | 해당 없음 | 공급자 견적 경쟁, 고객 직접 선택 | 해당 없음 | 없음 | 없음 | 견적 발송 과금 + 멤버십 |

### (b) 우리 차별점(근거 있는 것만)

1. **돈을 내는 쪽이 동료다.** 경쟁 서비스는 사업주가 급여나 보너스를 정한다(Instawork 가격 안내, Shyft 블로그, US11922346B2). 우리는 쉬고 싶은 알바생이 자기 휴일값을 추가 보상으로 내고, 사업주 기본 급여는 그대로 둔다. 휴일을 원하는 사람의 지불 의사를 그대로 가격으로 만든다. 조사 범위에서 같은 구조는 찾지 못했다.
2. **사업주는 링크 하나로 승인한다.** 시프티·Deputy·Sling은 사업주가 앱을 설치하고 직원을 등록해야 교대가 돈다. 시프티는 직원끼리 요청도 못 보낸다(FAQ). 우리는 요청자가 링크를 보내고, 사업주는 최소 인증 후 여러 명을 한 번에 승인한다. 사업주 쪽 도입 비용이 거의 없다.
3. **대기 인력에도 가격이 붙는다.** WorkWhile은 대기 보상을 주지만 플랫폼이 예측해서 잡는 방식이다(누가 금액을 정하는지 미확인). 우리는 근무자가 대기 시간을 올리고 여러 사업주가 대기 보상을 경쟁적으로 제안한다.
4. **최저가 경쟁이 아니다.** 간호사 역경매와 US6587831B1의 역입찰은 최저 임금 낙찰이다. 우리는 기본 급여는 고정하고 추가 보상만 경매하며, 낙찰은 요청자가 경력·적합성까지 보고 직접 고른다. 근무자 몫이 기본 급여 아래로 내려가지 않는다. 직접 선택 자체는 US20080046305A1에 있는 공지 기술이라 단독으로 내세우지 않는다.
5. **하루짜리 시즌 거래소.** 비교한 서비스 중 특정 휴일 하나를 노린 곳은 없었다. 크리스마스는 쉬고 싶은 사람과 일해서 벌고 싶은 사람이 동시에 몰리는 날이라 양쪽 수요가 한 번에 모인다. 다만 실제 수요는 검증하지 않았다(PRD 15절).

### (c) 트레이드오프

| 선택 | 얻는 것 | 잃는 것·위험 | 완화책 |
| --- | --- | --- | --- |
| 경매(양방향 제안) vs 고정가 | 휴일값을 시장이 정함. 일하고 싶은 사람이 자기 조건을 제시 | 협상 피로. 같은 근무에 사람마다 보수가 달라 불공정해 보임(간호사 앱 비판). 근무 직전까지 버티는 행동 | 마감 시간 필수. "제안 허용 안 함" 선택지로 고정가 모드 제공. 실시간 시세는 거래가와 제안가를 나눠 표시(PRD 14) |
| 추가 보상만 경매 | 기본 급여가 법정·계약 임금 아래로 못 내려감. 사업주 인건비 불변이라 승인이 쉬움 | 요청자 부담이 커서 저소득 알바생에게 불리. 추가 보상이 사적 금전 거래라 세금·근로소득 구분이 애매 | 추천 범위 표시. 추가 보상 0원(조건 수락만)도 허용. 정산 명세 제공, 세무 검토 |
| 요청자 직접 선택 vs 자동 낙찰 | 경력·적합성 반영, 최저가 경쟁 방지 | 선택이 늦어 근무 공백. 기준이 보이지 않아 탈락자 불만 | 마감 임박 알림. 비교 화면(S07)에 경력·승인 상태 같이 표시. 직접 선택은 공지 기술이라 차별점으로 과장하지 않음 |
| 공유 링크 승인 vs 사업주 계정 | 사업주 도입 장벽이 거의 없음. 바이럴 경로 | 링크 유출·사칭 승인. 사업주 데이터를 못 모아 구독 전환이 약함 | 요청별 일회성 토큰 + 간편 인증. 조건 변경 시 재승인. 직접 모집이 필요한 사업주만 계정 전환 유도 |
| 호가창 메타포 vs PRD의 비공개 제안 | 심사·홍보에서 직관적인 그림 | PRD 14절은 "비공개 제안", 15절은 거래소 메타포를 보조로 둠. 호가를 다 공개하면 지원자 개인정보·경쟁 압박 문제 | 개인 식별 없이 가격대 분포만 공개, 개별 제안은 요청자에게만 공개(PRD 4.6) |
| 크리스마스 한정 vs 상시 | 수요 집중, 메시지 선명, 운영 범위 작음 | 1년에 하루라 재방문·매출이 적음. 콜드스타트를 매년 다시 겪음 | 같은 틀로 설·추석·연말 확장. 대기 인력 풀과 신뢰도는 연중 유지 |
| 근무자 보증금 보류 | 근로기준법 제20조(위약 예정 금지) 위험 회피, 근무자 진입 쉬움 | 노쇼를 돈으로 막지 못함 | 신뢰도 점수, 노쇼 시 사전 대기 인력 자동 호출, 요청자 예치금 환불 규칙 |
| 대기 보상 지급(미호출 포함) | 근무자가 대기를 올릴 이유가 생김. 사업주는 확실한 예비 인력 확보 | 대기시간이 근로시간으로 인정되면 최저임금 하한이 걸림(제50조 제3항). 사업주 비용 증가 | 도착 시간·활동 제한을 느슨한 선택지 위주로. 대기 보상 하한 안내. 법률 검토 전에는 P1 기능으로 시연만 |
| 근무자에게 수수료 안 받음 | 공급(근무자) 확보 쉬움. 구직자 요금 1% 상한 문제 회피 | 수익이 요청자·사업주 쪽에만 있음. PRD 6·13절은 수수료 대상을 아직 정하지 않음(이 문서는 지시대로 "근무자 무료" 기준) | 사업주 구독·긴급 매칭 수수료를 주 수익으로. 요청자 수수료가 고시상 어떤 요금인지 확인 |
| 유료직업소개 등록 vs 정보제공에 머물기 | 등록하면 예치·확정·수수료를 정식으로 운영 | 등록 요건(자격자, 사무실) 부담. 정보제공에 머물면 수수료·예치 구조를 설명하기 어려움 | 출시 전 등록 또는 등록 사업자와 제휴. 해커톤 단계는 시뮬레이션으로 명시 |

### (d) 심사 발표용 한 문단

> 크리스마스에 쉬고 싶은 알바생과 그날 벌고 싶은 사람은 지금 단체 채팅방에서 서로를 찾고, 보상과 사장님 승인을 따로 협의합니다. 알바몬·당근알바 같은 구인 앱은 사장님이 정한 고정가 공고이고, 시프티·Deputy 같은 근무표 앱은 사장님이 설치해야 하며 교대에 돈이 오가지 않습니다. SOLO EXCHANGE는 쉬고 싶은 사람이 자기 휴일값을 추가 보상으로 걸고, 일하고 싶은 사람이 제안·역제안하는 거래소입니다. 사장님 기본 급여는 그대로 두고 추가 보상만 거래하므로 최저임금 아래로 내려가는 경쟁이 없고, 사장님은 링크 하나로 여러 지원자를 승인합니다. 긴급 결원에는 근무자가 올린 대기 시간을 사장님들이 대기 보상으로 경쟁해 잡고, 호출되지 않아도 대기 보상을 받습니다. 근무 입찰·역경매 같은 요소는 기존 특허와 간호사 앱에 있지만, 동료가 휴일값을 내는 구조, 계정 없는 링크 승인, 근무자 주도 대기 역경매의 조합은 조사 범위에서 찾지 못했습니다.

### 예상 질문 5개와 답

1. **Q. 알바몬·당근알바에 급구 공고를 올리면 되지 않나?**
   A. 그쪽은 사장님이 공고를 올리고 가격을 정합니다. 대타가 필요한 건 쉬고 싶은 알바생인데, 그 사람이 쓸 수 있는 도구가 없습니다. 우리는 요청자가 직접 올리고 보상을 걸고, 사장님은 승인만 합니다. 당근알바는 약관상 고용계약에 관여하지 않는 정보제공 서비스라 승인·예치·확정 흐름이 없습니다.

2. **Q. 경매면 근무자 보수가 깎이는 것 아닌가? 간호사 앱도 비판받았다.**
   A. 간호사 역경매는 임금 자체를 낮춰 부르는 방식입니다. 우리는 기본 급여(2026년 최저임금 10,320원 이상)를 고정하고 그 위 추가 보상만 다루며, 최저가 자동 낙찰도 없습니다. 근무자가 받는 돈은 기본 급여 아래로 내려가지 않습니다.

3. **Q. 직업안정법상 유료직업소개 아닌가? 등록은 했나?**
   A. 고용계약 성립을 돕고 수수료를 받으면 등록 대상일 가능성이 높다고 봅니다. 해커톤 버전은 결제·예치를 시뮬레이션만 하고, 출시 전에 등록하거나 등록 사업자와 제휴할 계획입니다. 근무자에게는 수수료를 받지 않아 구직자 요금 상한(1%) 문제도 피합니다.

4. **Q. 대기 보상은 근로시간 아닌가? 최저임금 문제는?**
   A. 사용자의 지휘·감독 아래 있으면 근로시간으로 봅니다(근로기준법 제50조 제3항, 대법원 2014다74254). 그래서 도착 시간과 활동 제한을 계약마다 정하게 하고, 제한이 강한 계약에는 대기 보상 하한을 안내합니다. 이 기능은 법률 검토 전까지 P1 시연 범위에 둡니다.

5. **Q. 노쇼는 어떻게 막나? 보증금을 받으면 되지 않나?**
   A. 근로자에게 위약금을 미리 정하는 계약은 근로기준법 제20조로 무효이고 처벌 대상이라 보증금은 보류했습니다. 대신 신뢰도 점수, 노쇼 발생 시 사전 대기 인력 즉시 호출, 요청자 예치금 환불 규칙으로 대응합니다.

---

## 5. 출처 목록(본문에 쓴 것)

- Instawork 가격: https://help.instawork.com/en/articles/5854747-instawork-business-pricing , https://instawork.com/pricing
- Wonolo 비교(자사 글): https://www.wonolo.com/blog/best-platforms-find-hourly-workers
- Shiftsmart: https://help.shiftsmart.com/hc/en-us/articles/28869019931156-How-Shiftsmart-works , https://gigworker.com/shiftsmart-review/
- ShiftPixy: https://nrn.com/restaurant-labor/3-tools-to-working-within-the-gig-economy , https://www.benzinga.com/node/15978089
- WorkWhile Standby Shift: https://www.builtinsf.com/articles/workwhile-standby-shift-rollout-20251204
- Deputy: https://help.deputy.com/hc/en-au/articles/4688726501135 , https://www.deputy.com/features/shift-swapping
- Sling: https://support.toasttab.com/en/article/Sling-by-Toast-Available-Shifts-Shift-Swaps-and-Shift-Offers
- When I Work(2차): https://www.capterra.com/employee-scheduling-software/trending-topics/how-can-hourly-staff-swap-shifts-and-pick-up-open-shifts-in-employee-scheduling-software/
- Shyft / MangoApps: https://www.myshyft.com/blog/shift-marketplace-incentives/ , https://www.mangoapps.com/help/shift_marketplace_app_overview
- Timee: https://www.excite.co.jp/news/article/Prtimes_2020-11-06-16549-158/ , https://www.all-senmonka.jp/moneyizm/money/74941
- 간호사 입찰: https://www.myamericannurse.com/staffing-though-web-based-open-shift-bidding/ , https://www.pymnts.com/healthcare/2023/hospitals-adopt-gig-economy-apps-nurses-seek-flexible-hours/ , https://rooseveltinstitute.org/publications/uber-for-nursing/
- 알바몬·알바천국: https://tossplace.com/story/parttime_hiring_platforms
- 당근알바: https://www.daangn.com/policy/jobs_terms , https://magazine.hankyung.com/job-joy/article/202411064651d
- 급구: https://apps.apple.com/kr/app/%EA%B8%89%EA%B5%AC-%EC%95%8C%EB%B0%94%EB%A5%BC-%EC%89%BD%EA%B2%8C-%EA%B5%AC%ED%95%98%EB%8B%A4/id1024369566
- 알바엔젤: https://apps.apple.com/us/app/id6474730392
- 시프티: https://shiftee.io/ko/help/article/editShiftRequest , https://shiftee.io/ko/help/article/requestFaq , https://shiftee.io/ko/help/article/approversByAccessLevel
- 숨고·크몽: https://soomgo.com/pro , https://biz.sbs.co.kr/amp/article/20000342955 , https://wikidocs.net/blog/@knarchive/26221/
- 특허: https://patents.google.com/patent/US6587831B1/en , https://patents.google.com/patent/US20080046305A1/en , https://patents.google.com/patent/US11922346B2/en , https://patents.google.com/patent/US20080275754A1/en
- 직업안정법: https://www.nepla.ai/law/직업안정법 , https://www.gwangjin.go.kr/portal/main/contents.do?menuNo=200687
- 소개요금: https://www.nodong.kr/instruction/406602 , https://www.yugacrew.com/crewletter/job-agency-fee-helper-limit
- 최저임금: https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/news/1308402_1114.html , https://www.koreajoongangdaily.com/news/2025-07-11/national/socialAffairs/Next-years-minimum-wage-to-rise-to-10320-won-first-decision-on-pay-by-Lee-govt/2350555
- 대기시간: https://korea.legal/wiki/%EB%8B%B9%EC%A7%81%C2%B7%EB%8C%80%EA%B8%B0%EC%8B%9C%EA%B0%84%EC%9D%98-%EA%B7%BC%EB%A1%9C%EC%8B%9C%EA%B0%84%EC%84%B1/ , https://www.law.go.kr/LSW/precInfoP.do?precSeq=186261
- 위약 예정 금지: https://www.nodong.kr/words/406445 , https://www.lawtalk.co.kr/posts/166291
- 플랫폼 노동: https://www.newsis.com/view/NISX20260120_0003483028 , https://www.mt.co.kr/economy/2026/09/10/2026090915404884079 , https://www.lawtimes.co.kr/news/articleView.html?idxno=225837
