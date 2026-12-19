"""그림 1(대타 경매 흐름도)을 PNG로 그린다.

맑은 고딕은 작은 크기에서 받침이 깨지므로 3배 크기로 그린 뒤 줄인다.
실행: python -X utf8 make_figure.py <출력 PNG 경로>
"""
import sys
from PIL import Image, ImageDraw, ImageFont

S = 3                       # 확대 배율
W, H = 1800, 1120           # 최종 크기(px)
FONT = "C:/Windows/Fonts/malgun.ttf"
BOLD = "C:/Windows/Fonts/malgunbd.ttf"

img = Image.new("RGB", (W * S, H * S), "white")
d = ImageDraw.Draw(img)


def f(path, size):
    return ImageFont.truetype(path, size * S)


F_ACTOR = f(BOLD, 30)
F_TITLE = f(BOLD, 34)
F_BODY = f(FONT, 32)
F_NOTE = f(FONT, 28)
INK = (20, 20, 20)
GREY = (110, 110, 110)


def box(x, y, w, h, actor, title, lines, dashed=False):
    x, y, w, h = x * S, y * S, w * S, h * S
    if dashed:
        step = 14 * S
        for xx in range(x, x + w, step):
            d.line([(xx, y), (min(xx + step // 2, x + w), y)], fill=INK, width=2 * S)
            d.line([(xx, y + h), (min(xx + step // 2, x + w), y + h)], fill=INK, width=2 * S)
        for yy in range(y, y + h, step):
            d.line([(x, yy), (x, min(yy + step // 2, y + h))], fill=INK, width=2 * S)
            d.line([(x + w, yy), (x + w, min(yy + step // 2, y + h))], fill=INK, width=2 * S)
    else:
        d.rectangle([x, y, x + w, y + h], outline=INK, width=3 * S)
    cy = y + 16 * S
    d.text((x + 18 * S, cy), actor, font=F_ACTOR, fill=GREY)
    cy += 44 * S
    d.text((x + 18 * S, cy), title, font=F_TITLE, fill=INK)
    cy += 54 * S
    for ln in lines:
        d.text((x + 18 * S, cy), ln, font=F_BODY, fill=INK)
        cy += 44 * S


def arrow(x1, y1, x2, y2):
    x1, y1, x2, y2 = x1 * S, y1 * S, x2 * S, y2 * S
    d.line([(x1, y1), (x2, y2)], fill=INK, width=3 * S)
    a = 14 * S
    if x2 > x1:      # 오른쪽
        pts = [(x2, y2), (x2 - a, y2 - a // 2), (x2 - a, y2 + a // 2)]
    elif x2 < x1:    # 왼쪽
        pts = [(x2, y2), (x2 + a, y2 - a // 2), (x2 + a, y2 + a // 2)]
    else:            # 아래
        pts = [(x2, y2), (x2 - a // 2, y2 - a), (x2 + a // 2, y2 - a)]
    d.polygon(pts, fill=INK)


BW, BH = 540, 310
X = [30, 630, 1230]
Y1, Y2 = 30, 420

# 첫째 줄: 등록 → 비공개 제안 → 1:1 협상
box(X[0], Y1, BW, BH, "요청자", "① 대타 요청 등록",
    ["기본 급여(사업주 지급, 고정)", "+ 추가 보상(요청자 지급)", "비공개 상한, 모집 마감,", "제안 허용 여부"])
box(X[1], Y1, BW, BH, "근무자 여럿", "② 비공개 제안",
    ["추가 보상 금액을 제안", "각자 자기 제안만 봄", "남에게는 지원자 수만 보임"])
box(X[2], Y1, BW, BH, "요청자 ↔ 근무자 (1:1)", "③ 협상",
    ["역제안 · 재제안", "수락 · 거절 · 철회", "합의 금액은 상한 이하"])
arrow(X[0] + BW, Y1 + BH // 2, X[1], Y1 + BH // 2)
arrow(X[1] + BW, Y1 + BH // 2, X[2], Y1 + BH // 2)

# 둘째 줄: 승인 ← 선택 ← 확정 (오른쪽에서 왼쪽으로)
box(X[2], Y2, BW, BH, "사업주 (공유 링크)", "④ 승인",
    ["여러 명 승인 또는 전체 거절", "화면에 금액 없음,", "이름은 가려서 표시"])
box(X[1], Y2, BW, BH, "요청자", "⑤ 직접 선택",
    ["승인된 지원자 중 한 명", "최저가 자동 낙찰 없음"])
box(X[0], Y2, BW, BH, "근무자 + 요청자", "⑥ 확정",
    ["근무자 조건 동의", "+ 추가 보상 예치(에스크로)", "→ 거래 확정"])
arrow(X[2] + BW // 2, Y1 + BH, X[2] + BW // 2, Y2)
arrow(X[2], Y2 + BH // 2, X[1] + BW, Y2 + BH // 2)
arrow(X[1], Y2 + BH // 2, X[0] + BW, Y2 + BH // 2)

# 셋째 줄: 시세판
Y3 = 810
box(X[0], Y3, 3 * BW + 120, 220, "모든 사용자", "⑦ 시세판",
    ["확정된 거래만 집계해 공개: 평균 체결가, 최근 체결가",
     "개별 제안 금액은 공개하지 않음"], dashed=True)
arrow(X[0] + BW // 2, Y2 + BH, X[0] + BW // 2, Y3)

d.text((X[0] * S, (H - 70) * S),
       "실선 상자: 거래 단계   점선 상자: 공개 정보   화살표: 진행 순서",
       font=F_NOTE, fill=GREY)

out = img.resize((W, H), Image.LANCZOS)
out.save(sys.argv[1] if len(sys.argv) > 1 else "figure1_flow.png", dpi=(200, 200))
