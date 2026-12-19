# SOLO EXCHANGE: 관련 학술 논문

작성 2026-12-19 · 기준 문서 `docs/PRD.md` v0.1, `docs/PRIOR_ART.md`

Consensus 검색과 웹 검색으로 찾았다. 서지 정보(제목·저자·연도·학술지·DOI)는 Crossref 또는 출판사·저장소 페이지에서 확인한 것만 적었다. "발견"은 초록 기준 요약이고 원문 전체를 읽지는 않았다. 확인이 덜 된 항목은 표시해 두었다. 논문 21편. 초록 원문과 해석 표는 `docs/PAPERS_ABSTRACTS.md`.

---

## 0. 피치에 쓸 결론 5줄

1. **휴일·비선호 시간에는 값이 있다.** 근로자는 사업주가 임박해 정하는 일정을 피하려고 임금의 약 20%를 포기할 의향이 있다(Mas & Pallais 2017). 쉬고 싶은 알바생이 추가 보상을 내는 구조는 이 지불 의사를 가격으로 만든다.
2. **근무 교환을 허용하면 양쪽 후생이 오른다는 이론·사례가 있다**(시간 교환 매칭, 간호사 근무 경매). 다만 기존 연구의 경매는 사업주·병원이 설계한 내부 제도이고, 동료가 자기 돈으로 대타 보상을 거는 P2P 구조를 다룬 논문은 이번 검색에서 찾지 못했다.
3. **"최저가 자동 낙찰이 아닌 직접 선택"은 조건부로만 유리하다.** 구매자 선택형 역경매는 입찰자가 충분히 많을 때만 구매자 후생을 높인다(Engelbrecht-Wiggans 외 2007). 크리스마스 하루, 매장 하나 단위에서는 지원자 수가 적을 수 있으니 고정가 모드도 같이 둬야 한다.
4. **일정 불안정은 건강·수면·경제적 안정에 해롭고, 예측 가능성을 높이면 개선된다**(Schneider & Harknett 2019, Harknett 외 2021). 대기 보상을 미호출 때도 주는 설계는 이 비용을 근로자에게 떠넘기지 않는 장치로 설명할 수 있다.
5. **대기시간은 제약이 강할수록 근로시간이 된다**(EU 사법재판소 2021 판결 평석, 국내 플랫폼 그림자 노동 연구). 도착 시간·활동 제한을 강하게 걸면 대기 보상이 최저임금 하한에 묶이고, 플랫폼이 지휘하면 근로자성 문제가 커진다(대법원 2024두32973 평석).

---

## 1. 근무 교환·근무 입찰 메커니즘

### 1-1. Organizing Time Exchanges: Lessons from Matching Markets
- 저자·연도·학술지: Tommy Andersson, Ágnes Cseh, Lars Ehlers, Albin Erlanson · 2021 · *American Economic Journal: Microeconomics* 13(1), 338–373
- DOI: [10.1257/mic.20180236](https://doi.org/10.1257/mic.20180236)
- 발견: 시간 단위를 서로 주고받는 플랫폼을 매칭 시장으로 모형화하고, 조작 불가능하면서 균형 잡힌(받은 만큼 준) 교환을 최대화하는 메커니즘을 제시했다.
- 우리 설계와의 관계: **설계 근거.** 돈 없이 시간만 맞바꾸는 시장은 불균형·조정 실패가 생긴다는 점을 보여 준다. 우리는 추가 보상(돈)으로 불균형을 메우는 쪽이라, 이 논문을 "왜 돈이 필요한가"의 배경으로 쓸 수 있다.

### 1-2. Accommodating individual preferences in nurse scheduling via auctions and optimization
- 저자·연도·학술지: Melanie L. De Grano, D. J. Medeiros, David Eitel · 2009(온라인 2008) · *Health Care Management Science* 12(3), 228–242
- DOI: [10.1007/s10729-008-9087-2](https://doi.org/10.1007/s10729-008-9087-2)
- 발견: 간호사가 포인트로 원하는 근무·휴일에 입찰하고 최적화 모형이 병원 제약 안에서 낙찰하는 2단계 방식으로, York Hospital 응급실에서 높은 낙찰 비율의 근무표를 몇 분 만에 만들었다.
- 우리 설계와의 관계: **선행 사례(차별점 대비).** 근무 경매 자체는 오래된 아이디어다. 여기서는 화폐가 아니라 포인트이고 병원이 운영한다. 우리는 실제 돈, 동료 간 거래, 사업주 링크 승인이라는 점이 다르다.

### 1-3. Uniform-price auctions in staffing for self-scheduling service
- 저자·연도·학술지: Yanling Chang, Lu Sun, Matthew F. Keblis, Jie Yang · 2021(온라인 2020) · *IISE Transactions* 53(6), 719–734
- DOI: [10.1080/24725854.2020.1841345](https://doi.org/10.1080/24725854.2020.1841345)
- 발견: 재택 콜센터 같은 자율 일정 서비스에서 단일가격 경매로 인력을 모으는 방식을 고정 임금 방식과 비교하고, 미리 통지가 필요한 인력과 즉시 투입 가능한 인력을 섞는 조건을 분석했다.
- 우리 설계와의 관계: **설계 근거(긴급 대비 인력).** "사전 대기 계약 인력 + 즉시 호출 인력" 두 층 구조(PRD 5절)가 운영 연구에서도 다뤄지는 구조임을 보여 준다. 언제 경매가 고정 임금보다 나은지에 대한 근거로 쓸 수 있다.

### 1-4. Improving Scheduling Outcomes with a Dutch Auction (확인 수준 낮음)
- 저자·연도·출처: Justin Hadad · 2021 · Carolina Digital Repository(UNC Chapel Hill) 수록 원고, 동료 심사 여부 미확인
- URL: [Consensus 색인](https://consensus.app/papers/details/w:61f9f3fb-ee1e-4367-bb95-340962a41fc4/) (원문 PDF는 접근이 막혀 열람 못 함)
- 발견: 근무 교환(trading cycles)을 허용하면 교환 비용이 크지 않은 한 근로자와 사업주 모두 후생이 엄격히 오르고, 비선호 근무의 임금을 올려 가는 네덜란드식 경매는 안정적 배정을 보장한다고 주장한다.
- 우리 설계와의 관계: **설계 근거(보조).** "교환을 허용하면 사업주도 이득"이라는 주장과 직접 맞닿는다. 다만 학술지 논문이 아니므로 발표에서 단독 근거로 쓰지 않는다.

---

## 2. 경매 설계: 비공개 입찰, 직접 선택, 고정가와의 비교

### 2-1. A Comparison of Buyer-Determined and Price-Based Multiattribute Mechanisms
- 저자·연도·학술지: Richard Engelbrecht-Wiggans, Ernan Haruvy, Elena Katok · 2007 · *Marketing Science* 26(5), 629–641
- DOI: [10.1287/mksc.1070.0281](https://doi.org/10.1287/mksc.1070.0281)
- 발견: 구매자가 가격 외 품질까지 보고 자유롭게 고르는 역경매는 입찰자가 충분히 많을 때만 구매자 후생을 높이고, 입찰자가 적고 비용·품질 상관이 낮으면 최저가 낙찰이 낫다(이론+실험).
- 우리 설계와의 관계: **리스크.** 요청자 직접 선택(PRD 4.6 "최저가 자동 선정 없이")은 지원자가 적으면 손해일 수 있다. 지원자 수가 적을 때 고정가·선착순 모드로 바꾸는 근거로 쓴다.

### 2-2. Sealed bid auctions versus ascending bid auctions: an experimental study
- 저자·연도·학술지: Christer Andersson, Ola Andersson, Tommy Andersson · 2013(온라인 2012) · *Review of Economic Design* 17(1), 1–16
- DOI: [10.1007/s10058-012-0129-3](https://doi.org/10.1007/s10058-012-0129-3)
- 발견: 이론적 성질이 같은 두 형식을 실험하니, 비공개 입찰이 일관된 응답·효율 등 모든 지표에서 약간 더 나았고 공개 오름 경매는 반복할수록 나아졌다.
- 우리 설계와의 관계: **설계 근거.** 호가창 없이 비공개로 제안받는 방식(PRD 14절, PRIOR_ART 트레이드오프)이 처음 쓰는 사용자에게 불리하지 않다는 실험 근거다. 한 번뿐인 크리스마스 거래라 "반복 학습" 이점이 작은 공개 경매보다 맞는다.

### 2-3. Auctions versus Posted Prices in Online Markets
- 저자·연도·학술지: Liran Einav, Chiara Farronato, Jonathan Levin, Neel Sundaresan · 2018 · *Journal of Political Economy* 126(1), 178–215
- DOI: [10.1086/695529](https://doi.org/10.1086/695529)
- 발견: eBay에서 경매가 줄고 고정가가 늘어난 원인을 분석해, 판매자 경험·품목 구성 변화가 아니라 판매 확률 하락과 경매에 대한 상대 수요 하락이 원인이며 그중 상대 수요 하락이 더 중요하다고 추정했다.
- 우리 설계와의 관계: **리스크.** 사용자는 협상 피로를 싫어한다. "제안 허용 안 함"(고정가 모드)을 기본값 후보로 두고, 경매는 원하는 사람만 쓰게 하는 근거다.

### 2-4. Effect of Auction Design on Bidder Entry: Evidence from An Online Labor Market
- 저자·연도·학술지: Yili Hong, Benjamin Shao, Pei-yu Chen, Chen Liang · 2018 · *Proceedings of the 51st Hawaii International Conference on System Sciences (HICSS)*
- DOI: [10.24251/hicss.2018.433](https://doi.org/10.24251/hicss.2018.433)
- 발견: 구매자 선택형 역경매 방식의 온라인 노동 플랫폼에서, 마감 기간이 길고 설명이 길수록 입찰 수는 늘지만 경험이 적은 입찰자가 몰려 계약·완료 확률이 낮아졌다.
- 우리 설계와의 관계: **설계 근거.** 모집 마감(PRD 4.3 필수 항목)을 너무 길게 두지 않고, 근무 내용·필요 경력을 구체적으로 적게 하는 입력 설계의 근거다.

---

## 3. 근무 일정 불안정과 유연성의 가치

### 3-1. Valuing Alternative Work Arrangements
- 저자·연도·학술지: Alexandre Mas, Amanda Pallais · 2017 · *American Economic Review* 107(12), 3722–3759
- DOI: [10.1257/aer.20161500](https://doi.org/10.1257/aer.20161500)
- 발견: 콜센터 채용 현장 실험에서 평균 근로자는 사업주가 임박해 정하는 일정을 피하려고 임금의 20%를 포기하려 했고, 이는 주로 저녁·주말 근무 회피 때문이었다.
- 우리 설계와의 관계: **설계 근거(핵심).** 휴일·주말 근무를 피하는 데 사람들이 실제로 돈을 낸다는 대표 실증이다. "쉬고 싶은 사람이 추가 보상을 낸다"는 가격 구조의 경제학적 근거로 쓴다.

### 3-2. The Value of Flexible Work: Evidence from Uber Drivers
- 저자·연도·학술지: M. Keith Chen, Judith A. Chevalier, Peter E. Rossi, Emily Oehlsen · 2019 · *Journal of Political Economy* 127(6), 2735–2794
- DOI: [10.1086/702171](https://doi.org/10.1086/702171)
- 발견: 운전자의 유보임금이 시간마다 크게 달라지며, 실시간 유연성 덕분에 덜 유연한 근무 형태보다 잉여가 두 배 이상이라고 추정했다.
- 우리 설계와의 관계: **설계 근거.** 같은 날 같은 시간이라도 사람마다 일하려는 최소 금액이 다르다는 근거다. 근무자가 희망 보상을 직접 올리는 "근무 가능 시간 등록형"(PRD 4.4)이 이 차이를 활용한다.

### 3-3. Consequences of Routine Work-Schedule Instability for Worker Health and Well-Being
- 저자·연도·학술지: Daniel Schneider, Kristen Harknett · 2019 · *American Sociological Review* 84(1), 82–114
- DOI: [10.1177/0003122418823184](https://doi.org/10.1177/0003122418823184)
- 발견: 미국 서비스업 시간제 근로자 조사에서 불안정·예측 불가능한 일정은 심리적 고통, 수면 질 저하, 불행과 관련되었고 그 연관은 저임금보다 강했다.
- 우리 설계와의 관계: **차별점·리스크 양면.** 대타 시장은 일정을 근로자가 스스로 조정하게 해 주는 장치로 설명할 수 있다. 반대로 긴급 호출이 잦아지면 우리가 불안정을 키울 수 있으므로 호출 빈도·통지 시간을 관리해야 한다.

### 3-4. Improving health and economic security by reducing work schedule uncertainty
- 저자·연도·학술지: Kristen Harknett, Daniel Schneider, Véronique Irwin · 2021 · *PNAS* 118(42)
- DOI: [10.1073/pnas.2107828118](https://doi.org/10.1073/pnas.2107828118)
- 발견: 시애틀 근무일정 보장 조례(2017)의 이중차분 분석에서 일정 예측 가능성이 높아지고 주관적 안녕, 수면 질, 경제적 안정이 개선되었다.
- 우리 설계와의 관계: **설계 근거(긴급 대비 인력).** 미국 일정 보장 법들은 임박한 변경에 사업주가 대가를 치르게 한다. 미호출이어도 대기 보상을 주는 PRD 5.1 규칙이 같은 논리라는 점을 설명할 때 쓴다.

### 3-5. Fair Workweek laws in the US: An appraisal of intended and unintended consequences
- 저자·연도·학술지: Daniel Schneider, Kristen Harknett, David Arbelaez · 2026 · *Science Advances* 12(26)
- DOI: [10.1126/sciadv.aea8632](https://doi.org/10.1126/sciadv.aea8632)
- 발견: 여러 도시·주의 공정 근무주 법은 사전 통지와 근무 간 휴식을 늘리고 임박 변경을 줄였으며, 다른 일자리 질이 나빠지는 보상적 후퇴는 발견되지 않았다. 효과는 지역 집행에 따라 크게 달랐다.
- 우리 설계와의 관계: **설계 근거.** 대기·호출에 값을 매겨도 사업주가 다른 조건을 깎는 부작용이 꼭 생기지는 않는다는 최신 근거다. 다만 미국 법 연구라 국내에 그대로 옮기지는 않는다.

---

## 4. 온디맨드 인력·대기 노동

### 4-1. Maximizing the Benefits of an On-Demand Workforce: Fill Rate-Based Allocation and Coordination Mechanisms
- 저자·연도·학술지: Tao Lu, Zhichao Zheng, Yuanguang Zhong · 2023 · *Manufacturing & Service Operations Management*
- DOI: [10.1287/msom.2021.0327](https://doi.org/10.1287/msom.2021.0327)
- 발견: 여러 기업이 수요 실현 전 정규 인력을 정하고, 플랫폼이 온디맨드 인력 보상률을 정한 뒤 실현 수요에 따라 배분하는 구조에서, 충족률 기반 계약으로 전체 이익을 최대화하고 나눌 수 있음을 보였다.
- 우리 설계와의 관계: **설계 근거(긴급 대비 인력).** 사전 대기 인력을 여러 사업주가 나눠 쓰는 구조와 가깝다. 다만 이 논문은 플랫폼이 보상을 정하고, 우리는 사업주들이 근무자에게 역경매로 제안한다는 점이 다르다(차별점).

### 4-2. Nonparametric Estimation of Matching Efficiency and Elasticity in a Spot Gig Work Platform: 2019–2023
- 저자·연도·출처: Hayato Kanayama, Suguru Otani · 2024~2025 · arXiv 2412.19024 / SSRN 워킹페이퍼 (Consensus는 2026년 *Journal of the Japanese and International Economies* 게재로 표시하나 직접 확인 못 함)
- URL: [arXiv 2412.19024](https://arxiv.org/abs/2412.19024), DOI(SSRN): [10.2139/ssrn.5812958](https://doi.org/10.2139/ssrn.5812958)
- 발견: 일본 스폿워크 플랫폼 Timee 자료로 보면 민간 플랫폼의 매칭 효율이 공공 고용서비스(Hello Work) 시간제 일자리보다 상당히 높았고 2022년 이후 차이가 커졌다.
- 우리 설계와의 관계: **시장 근거.** 하루 단위 단기 매칭에서 앱 플랫폼이 실제로 매칭을 빠르게 만든다는 근거다. 동시에 Timee는 사업주 고정가 모델이라 가격 협상이 있는 우리와 구분된다.

### 4-3. Does Stand-by Time Count as Working Time? The Court of Justice Gives Guidance in DJ v Radiotelevizija Slovenija and RJ v Stadt Offenbach am Main
- 저자·연도·학술지: Rebecca Zahn · 2021 · *European Papers* 6(1), 121–124
- DOI: [10.15166/2499-8249/456](https://doi.org/10.15166/2499-8249/456)
- 발견: EU 사법재판소는 집에서 보내는 대기시간이라도 여가를 관리할 능력이 객관적으로 매우 크게 제약되면 근로시간이 된다고 보았고, 판단은 각국 법원에 맡겼다.
- 우리 설계와의 관계: **리스크.** 국내 근로기준법 제50조 제3항·대법원 2014다74254와 같은 방향이다. "도착 가능 시간 15분", "대기 중 활동 제한"(PRD 5.3)이 엄격할수록 대기 전체가 근로시간이 될 수 있다.

### 4-4. 플랫폼 배달 경제를 뒷받침하는 즉시성의 문화와 그림자 노동 (Culture of Immediacy and Shadow Work in Platform Delivery Economy)
- 저자·연도·학술지: 박수민 · 2021 · 《경제와사회》 통권 130호, 208–236
- DOI: [10.18207/criso.2021..130.208](https://doi.org/10.18207/criso.2021..130.208)
- 발견: 국내 음식 배달 플랫폼 중 규모의 경제를 택한 기업은 더 많은 노동자를 대기시키며, 대기·준비 시간 같은 보상받지 못하는 그림자 노동이 늘어났다.
- 우리 설계와의 관계: **차별점.** 국내 플랫폼 노동에서 대기는 보통 무급이다. 우리는 대기 시간 자체에 가격을 붙이고 미호출이어도 지급하므로, 이 문제를 정면으로 다룬다고 말할 수 있다.

---

## 5. 플랫폼 중개·수수료·근로자성

### 5-1. Platform Competition in Two-Sided Markets
- 저자·연도·학술지: Jean-Charles Rochet, Jean Tirole · 2003 · *Journal of the European Economic Association* 1(4), 990–1029
- DOI: [10.1162/154247603322493212](https://doi.org/10.1162/154247603322493212)
- 발견: 양면 시장의 플랫폼은 양쪽을 모두 태워야 하며, 총가격 수준보다 양쪽에 가격을 어떻게 나누는지가 이용과 후생을 좌우한다.
- 우리 설계와의 관계: **설계 근거(수수료).** 근무자 무료, 요청자·사업주 과금이라는 비대칭 수수료(PRIOR_ART 트레이드오프)는 양면 시장 이론의 전형적 선택이다. 공급(근무자)을 먼저 태우는 근거로 쓴다.

### 5-2. Peer-to-Peer Markets
- 저자·연도·학술지: Liran Einav, Chiara Farronato, Jonathan Levin · 2016 · *Annual Review of Economics* 8, 615–635 (NBER WP 21496, 2015)
- DOI: [10.1146/annurev-economics-080315-015334](https://doi.org/10.1146/annurev-economics-080315-015334)
- 발견: 개인 간 시장 연구를 정리한 리뷰로, 탐색·매칭, 가격 결정 방식, 신뢰·평판, 기존 규제와의 관계를 핵심 설계 문제로 다룬다(리뷰 논문, 원문 미열람·주제 수준 요약).
- 우리 설계와의 관계: **설계 근거.** 동료끼리 돈을 주고받는 P2P 대타는 신뢰도·예치·평판이 없으면 굴러가지 않는다. 신뢰도 점수와 예치(PRD 6절)를 두는 이유를 설명할 때 쓴다.

### 5-3. 플랫폼 노동 종사자의 근로자성 판단기준과 보호방안: 대법원 2024. 7. 25. 선고 2024두32973 판결
- 저자·연도·학술지: 한권탁 · 2024 · 《가천법학》 17권 3호, 307–350
- DOI: [10.15335/glr.2024.17.3.009](https://doi.org/10.15335/glr.2024.17.3.009)
- 발견: 플랫폼을 통한 노무 제공자를 근로기준법상 근로자로 처음 인정한 대법원 판결을 평석하며, 알고리즘에 의한 지휘·감독과 플랫폼에 대한 경제적 종속성을 핵심 기준으로 제안했다.
- 우리 설계와의 관계: **리스크.** 평점으로 근무를 배제하거나 호출을 자동 배정하는 기능은 "알고리즘 지휘·감독"으로 읽힐 수 있다. 근로계약은 사업주와 근무자가 직접 맺고, 플랫폼은 선택을 돕기만 하는 현 설계를 유지해야 한다.

### 5-4. 초단시간 아르바이트 노동은 청년의 삶에 어떠한 영향을 미치는가 (How extreme part-time work affects young people's lives)
- 저자·연도·학술지: 김윤민 · 2023 · 《사회와 복지》 5권 2호, 35–56
- DOI: [10.15300/jcw.2023.12.31.35](https://doi.org/10.15300/jcw.2023.12.31.35)
- 발견: 노동법 사각지대의 초단시간 아르바이트 청년들은 평가절하된 노동, 부당함을 감내해야 하는 노동, 사회안전망의 틈에 놓인 노동을 경험한다고 보고하고, 신고 접근성과 사회보험 확대를 제안했다.
- 우리 설계와의 관계: **리스크.** 하루짜리 대타는 초단시간 근로가 되기 쉽다. 기본 급여 최저임금 검사, 주휴·보험 안내 같은 보호 장치를 화면에 넣어야 "청년 노동을 더 쪼갠다"는 비판을 피할 수 있다.

---

## 6. 찾지 못한 것

- **동료가 자기 돈으로 대타 보상을 거는 P2P 대타 시장**을 직접 다룬 논문은 Consensus·웹 검색 범위에서 찾지 못했다. 근무 교환 연구는 모두 사업주·병원이 운영하는 내부 제도이거나 화폐 없는 교환이었다.
- **국내 아르바이트 "대타"** 관행을 다룬 KCI 논문, **대기시간 근로시간성**을 다룬 국내 노동법 학술지 평석은 이번 검색에서 서지를 확인하지 못했다(판결문·실무 해설만 확인, PRIOR_ART 3절 참고). RISS·KCI에서 직접 검색이 더 필요하다.
- 근무자 대기 시간에 **사업주들이 역경매로 대기 보상을 제안**하는 구조를 다룬 논문도 찾지 못했다.

## 7. 확인 방법

- Consensus 검색 13회(간호사 근무 입찰, 근무 교환, 유연성 지불 의사, 일정 불안정, 대기시간 법, 양면 시장, 비공개 입찰, 온라인 노동 역경매, 구매자 선택형 경매, 일정 보장법, 온디맨드 인력, P2P 근무 교환 등)
- 웹 검색으로 국내 논문과 미확인 항목 보강, Crossref API로 제목·저자·DOI 대조, DBpia·KoreaScholar·교보스콜라 상세 페이지로 국내 논문 서지 확인
- 1-4(Hadad)는 원문 열람 실패, 4-2(Kanayama·Otani)는 학술지 게재 여부 미확인
