"""SEALED_BID_RATIONALE.docx 를 만든다(표준 라이브러리만 사용, OOXML 직접 작성).

실행: python -X utf8 build_paper.py <PAPERS_ABSTRACTS.md> <figure1_flow.png> <출력 .docx>
- 본문에 넣는 영어 인용문은 모두 PAPERS_ABSTRACTS.md 안에 글자 그대로 있는지 검사하고,
  하나라도 없으면 빌드를 멈춘다.
"""
import sys
import struct
import zipfile
from datetime import datetime, timezone
from xml.sax.saxutils import escape

ABSTRACTS, FIGURE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
SOURCE = open(ABSTRACTS, encoding="utf-8").read()

FONT = "Malgun Gothic"
BODY_SZ = 21          # 10.5 pt (half-points)
TEXT_W = 9638         # A4 폭 11906 DXA - 좌우 여백 1134(2.0 cm)*2 = 본문 폭 9638 DXA(17 cm)

# ---------------------------------------------------------------- 인용·참고문헌
REFS = {
    "mas": "Mas, A., & Pallais, A. (2017). Valuing Alternative Work Arrangements. American Economic Review, 107(12), 3722–3759. DOI: 10.1257/aer.20161500",
    "_time": "Andersson, T., Cseh, Á., Ehlers, L., & Erlanson, A. (2021). Organizing Time Exchanges: Lessons from Matching Markets. American Economic Journal: Microeconomics, 13(1), 338–373. DOI: 10.1257/mic.20180236",
    "nurse": "De Grano, M. L., Medeiros, D. J., & Eitel, D. (2009). Accommodating individual preferences in nurse scheduling via auctions and optimization. Health Care Management Science, 12(3), 228–242. DOI: 10.1007/s10729-008-9087-2",
    "uniform": "Chang, Y., Sun, L., Keblis, M. F., & Yang, J. (2021). Uniform-price auctions in staffing for self-scheduling service. IISE Transactions, 53(6), 719–734. DOI: 10.1080/24725854.2020.1841345",
    "pat831": "US6587831B1. System and method for online scheduling and shift management. Workforce Logistics. 1999 출원, 2003 등록(만료). Google Patents US6587831B1 (특허라 DOI 없음)",
    "pat305": "US20080046305A1. Automated auction method for staffing work shifts. 현 API Healthcare. 2007 출원(포기). Google Patents US20080046305A1 (특허라 DOI 없음)",
    "sealed": "Andersson, C., Andersson, O., & Andersson, T. (2013). Sealed bid auctions versus ascending bid auctions: an experimental study. Review of Economic Design, 17(1), 1–16. DOI: 10.1007/s10058-012-0129-3",
    "buyer": "Engelbrecht-Wiggans, R., Haruvy, E., & Katok, E. (2007). A Comparison of Buyer-Determined and Price-Based Multiattribute Mechanisms. Marketing Science, 26(5), 629–641. DOI: 10.1287/mksc.1070.0281",
    "entry": "Hong, Y., Shao, B., Chen, P., & Liang, C. (2018). Effect of Auction Design on Bidder Entry: Evidence from An Online Labor Market. Proceedings of the 51st Hawaii International Conference on System Sciences. DOI: 10.24251/hicss.2018.433",
    "posted": "Einav, L., Farronato, C., Levin, J., & Sundaresan, N. (2018). Auctions versus Posted Prices in Online Markets. Journal of Political Economy, 126(1), 178–215. DOI: 10.1086/695529",
    "pat754": "US20080275754A1. Automated management of a mixed workforce using priority queuing of automated bid dispatch. ZURISOFT. 2008 출원(포기). Google Patents US20080275754A1 (특허라 DOI 없음)",
}
ORDER = []


def c(*keys):
    """인용 번호. 처음 나온 순서대로 번호를 매긴다."""
    nums = []
    for k in keys:
        if k not in ORDER:
            ORDER.append(k)
        nums.append(ORDER.index(k) + 1)
    return "[" + ", ".join(str(n) for n in nums) + "]"


QUOTES_USED = []


def q(text):
    """초록 원문 인용. 원문 파일에 글자 그대로 있어야 한다."""
    if text not in SOURCE:
        raise SystemExit(f"인용문이 PAPERS_ABSTRACTS.md에 없음:\n{text}")
    QUOTES_USED.append(text)
    return text


# ---------------------------------------------------------------- XML 조각
def rpr(bold=False, italic=False, sz=None, color=None):
    s = f'<w:rFonts w:ascii="{FONT}" w:hAnsi="{FONT}" w:eastAsia="{FONT}" w:cs="{FONT}"/>'
    if bold:
        s += "<w:b/><w:bCs/>"
    if italic:
        s += "<w:i/><w:iCs/>"
    if color:
        s += f'<w:color w:val="{color}"/>'
    if sz:
        s += f'<w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/>'
    return f"<w:rPr>{s}</w:rPr>"


def run(text, **kw):
    return f'<w:r>{rpr(**kw)}<w:t xml:space="preserve">{escape(text)}</w:t></w:r>'


def runs(text, **kw):
    """**굵게** 표시만 지원한다."""
    out, bold = [], False
    for i, part in enumerate(text.split("**")):
        if part:
            out.append(run(part, bold=bold or kw.get("bold", False), **{k: v for k, v in kw.items() if k != "bold"}))
        bold = not bold
    return "".join(out)


def para(text="", style=None, align=None, keep_next=False, inner=None, **kw):
    ppr = ""
    if style:
        ppr += f'<w:pStyle w:val="{style}"/>'
    if keep_next:
        ppr += "<w:keepNext/>"
    if align:
        ppr += f'<w:jc w:val="{align}"/>'
    body = inner if inner is not None else runs(text, **kw)
    return f"<w:p><w:pPr>{ppr}</w:pPr>{body}</w:p>"


BODY = []


def P(text):
    BODY.append(para(text, style="BodyText"))


def H1(text):
    BODY.append(para(text, style="Heading1"))


def H2(text):
    BODY.append(para(text, style="Heading2"))


def QUOTE(en, ko, ref):
    """영어 원문 인용 + 한국어 풀이."""
    BODY.append(para(inner=run("“" + q(en) + "” ") + run(ref), style="QuoteEn"))
    BODY.append(para(inner=run("→ " + ko), style="QuoteKo"))


def CAPTION(text):
    BODY.append(para(text, style="Caption"))


def cell(text, w, header=False, first=False, last=False):
    borders = ""
    if header:
        borders = ('<w:tcBorders><w:top w:val="single" w:sz="12" w:space="0" w:color="000000"/>'
                   '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/></w:tcBorders>')
    elif last:
        borders = ('<w:tcBorders><w:top w:val="single" w:sz="2" w:space="0" w:color="808080"/>'
                   '<w:bottom w:val="single" w:sz="12" w:space="0" w:color="000000"/></w:tcBorders>')
    elif not first:
        borders = '<w:tcBorders><w:top w:val="single" w:sz="2" w:space="0" w:color="808080"/></w:tcBorders>'
    paras = "".join(para(t, style="TableText", bold=header) for t in text.split("\n"))
    return f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{borders}</w:tcPr>{paras}</w:tc>'


def TABLE(header, rows, widths):
    assert sum(widths) == TEXT_W, (sum(widths), TEXT_W)
    grid = "".join(f'<w:gridCol w:w="{w}"/>' for w in widths)
    trs = ['<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
           "".join(cell(h, w, header=True) for h, w in zip(header, widths)) + "</w:tr>"]
    for i, r in enumerate(rows):
        trs.append("<w:tr><w:trPr><w:cantSplit/></w:trPr>" +
                   "".join(cell(t, w, first=(i == 0), last=(i == len(rows) - 1)) for t, w in zip(r, widths)) + "</w:tr>")
    BODY.append(
        '<w:tbl><w:tblPr><w:tblW w:w="%d" w:type="dxa"/><w:jc w:val="center"/>'
        '<w:tblLayout w:type="fixed"/>'
        '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/>'
        '<w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>'
        '<w:tblLook w:val="0000"/></w:tblPr><w:tblGrid>%s</w:tblGrid>%s</w:tbl>' % (TEXT_W, grid, "".join(trs)))
    BODY.append(para("", style="AfterTable"))


def png_size(path):
    with open(path, "rb") as fh:
        head = fh.read(24)
    return struct.unpack(">II", head[16:24])


def FIGURE_PARA(width_cm):
    pw, ph = png_size(FIGURE)
    cx = int(width_cm * 360000)
    cy = int(cx * ph / pw)
    drawing = f'''<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">
<wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="1" name="그림 1" descr="대타 경매 흐름도"/>
<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
<pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="figure1_flow.png"/><pic:cNvPicPr/></pic:nvPicPr>
<pic:blipFill><a:blip r:embed="rIdImg1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'''
    BODY.append(para(inner=drawing, style="Figure"))


# ================================================================ 본문
BODY.append(para("비공개 입찰로 크리스마스 대타 보상을 정하는 이유", style="Title"))
BODY.append(para("SOLO EXCHANGE(크리스마스 노동거래소) 대타 경매 설계의 근거 검토", style="Subtitle"))
BODY.append(para("SOLO EXCHANGE 팀 · 해커톤 설계 문서 · 2026년 12월 19일", style="Byline"))

BODY.append(para("초록", style="AbstractHead"))
BODY.append(para(
    "크리스마스 근무를 쉬는 가치는 사람마다 크게 다르다. SOLO EXCHANGE는 쉬고 싶은 근무자(요청자)가 "
    "사업주가 정한 기본 급여 위에 추가 보상을 얹고, 대신 일할 근무자가 그 추가 보상을 비공개로 제안하는 "
    "대타 경매를 둔다. 제안은 요청자와 1:1로 협상하고, 사업주는 금액이 보이지 않는 공유 링크로 승인하며, "
    "요청자가 승인된 지원자 중 한 명을 고른다. 이 글은 이 방식을 공개 경매, 고정가 게시, 선착순, 사업주 배정과 "
    "비교하고, 각 설계 선택을 논문 초록의 원문 문장에 연결한다. 핵심 근거는 네 가지다. 비공개 입찰이 공개 오름 "
    "경매보다 실험의 모든 지표에서 같거나 나았다는 결과, 구매자가 직접 고르는 역경매는 입찰자가 충분할 때만 "
    "구매자에게 유리하다는 결과, 경매와 고정가 사이에 가격 발견과 편의가 맞바뀐다는 결과, 마감이 길수록 입찰은 "
    "늘지만 계약 성사율은 떨어진다는 결과다. 금액 비공개가 가격 깎기 경쟁을 막는다는 주장과 보수 사생활 보호는 "
    "논문 근거가 없어 설계 판단으로 따로 표시하고, 지원자가 적을 때와 협상 피로의 위험을 함께 적는다.",
    style="Abstract"))
BODY.append(para("주제어: 비공개 입찰, 구매자 선택형 역경매, 고정가, 근무 교대, 시장 설계", style="Keywords"))

# ---------------------------------------------------------------- 1
H1("1 서론")
P("12월 25일에 근무가 잡힌 시간제 근무자 가운데 일부는 그날을 쉬고 싶어 하고, 다른 일부는 그날 일해서 추가 "
  "수입을 얻고 싶어 한다. 지금은 지인이나 단체 채팅방으로 대타를 구하고, 보상과 사업주 승인을 따로 협의한다(PRD 1절). "
  "SOLO EXCHANGE는 이 거래를 한 화면에 모은다. 사업주가 주는 기본 급여는 그대로 두고, 쉬고 싶은 요청자가 낼 "
  "추가 보상만 거래 대상으로 삼는다.")
P("추가 보상을 어떻게 정할지가 이 글의 문제다. 같은 근무라도 그날을 쉬는 가치는 사람마다 다를 수 있다. 콜센터 구직자를 "
  "대상으로 한 선택 실험에서 Mas와 Pallais는 다음과 같이 보고했다 " + c("mas") + ".")
QUOTE("Most workers are not willing to pay for scheduling flexibility, though a tail of workers with high valuations allows for sizable compensating differentials.",
      "대부분의 근로자는 일정 유연성에 돈을 내려 하지 않지만, 이를 높게 평가하는 일부 근로자가 있어 상당한 보상 격차가 생길 수 있다.",
      c("mas"))
QUOTE("The average worker is willing to give up 20 percent of wages to avoid a schedule set by an employer on short notice, and 8 percent for the option to work from home.",
      "평균적인 근로자는 사용자가 촉박하게 정하는 일정을 피하려고 임금의 20%를, 재택근무 선택권에는 8%를 포기할 의향이 있다.",
      c("mas"))
P("이 연구는 크리스마스 대타를 다루지 않는다. 이 글은 이를 근무 일정에 대한 평가가 사람마다 크게 다를 수 있다는 배경으로만 "
  "쓴다. 평가가 고르지 않다면 하나의 고정 금액은 어떤 요청자에게는 너무 높고 어떤 근무자에게는 너무 낮을 수 있다는 것은 "
  "이 글의 **설계 판단**이다.")
P("이 글은 대타 추가 보상을 정하고 대타를 고르는 방식으로 왜 비공개 입찰을 쓰는지 묻는다. 비교할 대안은 공개 경매, 고정가 게시, "
  "선착순, 사업주 배정의 네 가지다. 근거는 팀이 정리한 PAPERS_ABSTRACTS.md의 초록 원문으로 한정했고 논문 본문은 읽지 않았다. "
  "인용은 초록 문장을 영어 그대로 옮기고 한국어 풀이를 붙였다. 초록에 없는 주장은 **설계 판단**이라고 표시했다.")

# ---------------------------------------------------------------- 2
H1("2 관련 연구")
H2("2.1 근무 경매와 근무 교환")
P("근무를 입찰로 배정하는 생각은 오래되었다. De Grano 등은 간호사가 포인트로 근무를 입찰하고 최적화 모델이 근무표를 채우는 "
  "두 단계 방식을 제안했고, 사례 병원에서 낙찰 비율이 높은 근무표를 몇 분 만에 만들었다고 보고했다 " + c("nurse") + ".")
P("이 사례는 병원이 운영하고 포인트를 쓴다. 우리는 동료끼리 실제 돈을 주고받고 사업주는 링크로 승인만 한다는 점이 다르다. "
  "Chang 등은 자기 일정 관리형 서비스 인력에서 균일가 경매를 고정 임금 모델과 비교했지만 " + c("uniform") + ", 초록에는 어느 조건에서 "
  "경매가 나은지 결론 문장이 없어 이 글은 경매와 고정 임금의 선택이 운영 연구에서도 다루는 문제라는 근거로만 쓴다. 특허 문헌에도 같은 요소가 있다. US6587831B1은 포인트 입찰과, 관리자가 정한 최고 임금 아래에서 "
  "직원이 임금을 제안해 최저가가 낙찰되는 역입찰을 담고 있다 " + c("pat831") + ". US20080046305A1의 수동 모드에서는 관리자가 자격과 "
  "동료 궁합을 보고 직접 고른다 " + c("pat305") + ". 이 두 건은 선행기술 조사(PRIOR_ART.md)가 요약한 공개 문헌이며 실험 결과가 아니다. 근무 입찰과 직접 선택 자체는 새롭지 않다.")

H2("2.2 경매 형식: 비공개 입찰과 공개 경매")
P("Andersson, Andersson, Andersson은 두 가지 다품목 경매 형식(공개 오름 경매와 비공개 입찰)을 실험으로 비교했다. 두 형식은 모두 최소 "
  "왈라스 균형 가격을 찾고 선호를 정직하게 밝히는 것이 균형이라는 이론적 성질을 공유한다 " + c("sealed") + ".")
QUOTE("The results suggest that the sealed bid mechanism performs weakly better in all of the investigated measures (consistent reporting, efficiency etc.).",
      "비공개 입찰은 조사한 모든 지표(일관된 응답, 효율 등)에서 공개 오름 경매와 같거나 더 나았다. ‘weakly better’는 엄격히 더 낫다는 뜻이 아니라 못하지 않다는 뜻이다.",
      c("sealed"))
QUOTE("In addition, we find that the performance of the ascending auction is increasing over time, whereas the sealed bid auction shows no such tendency.",
      "또한 공개 오름 경매의 성과는 시간이 갈수록 좋아졌지만 비공개 입찰에는 그런 경향이 없었다.", c("sealed"))

H2("2.3 구매자 선택형 역경매")
P("Engelbrecht-Wiggans 등은 조달 역경매에서 구매자가 잉여가 가장 큰 입찰을 자유롭게 고르는 ‘구매자 결정’ 방식과 최저가 입찰자에게 낙찰하는 ‘가격 기준’ 방식을 비교했다 " + c("buyer") + ".")
QUOTE("We find, both in theory and in the laboratory, that the “buyer-determined” mechanism increases the buyer's welfare only as long as enough suppliers compete.",
      "이론과 실험 모두에서, 구매자 결정 방식은 공급자가 충분히 많이 경쟁할 때에만 구매자 후생을 높였다.", c("buyer"))
QUOTE("If the number of suppliers is small and the correlation between cost and quality is low, the buyer is better off with the “price-based” mechanism.",
      "공급자 수가 적고 비용과 품질의 상관이 낮으면 구매자는 가격 기준 방식에서 더 낫다.", c("buyer"))
P("대타 경매에 옮기면 구매자는 추가 보상을 내는 요청자이고, 입찰자(공급자)는 추가 보상을 제안하는 근무자다. 긴급 대비 인력에서는 "
  "역할이 바뀌어, 여러 사업주가 대기 보상을 제안하고 근무자가 그중 하나를 고른다. Hong 등은 구매자 선택형 역경매를 쓰는 온라인 IT 외주 "
  "플랫폼 자료로 경매 기간의 효과를 분석했다 " + c("entry") + ".")
QUOTE("Our empirical analyses show that, in buyer-determined reverse auctions of online labor matching, auctions with a longer duration and a longer description attract more bids, but they also attract more low quality bidders with less experience and lower completion rate, and hence result in a lower probability of successful contracting and completion of software service projects.",
      "구매자 선택형 역경매에서 기간이 길고 설명이 긴 경매는 입찰을 더 많이 모으지만, 경험이 적고 완료율이 낮은 입찰자도 더 많이 끌어들여 계약과 완료 확률이 낮아졌다.",
      c("entry"))

H2("2.4 경매와 고정가")
P("Einav 등은 온라인 판매자가 경매 대신 주로 고정가를 쓰게 된 이유를 eBay 자료로 분석했다 " + c("posted") + ".")
QUOTE("We model the choice between auctions and posted prices as a trade-off between competitive price discovery and convenience.",
      "경매와 고정가의 선택을 경쟁을 통한 가격 발견과 편의 사이의 맞바꿈으로 모형화한다.", c("posted"))
QUOTE("Both favor posted prices; our estimates suggest the latter is more important for the auction decline.",
      "(판매 확률 하락과 경매에 대한 상대 수요 하락) 두 요인 모두 고정가에 유리하며, 경매 감소에는 뒤의 요인이 더 중요했다.", c("posted"))
P("이 논문은 경매를 지지하는 근거가 아니다. 경매와 고정가 사이에 가격 발견과 편의가 맞바뀐다고 보고, 판매자가 고정가로 옮겨 간 원인으로 "
  "경매의 판매 확률 하락과 경매에 대한 상대 수요 하락을 들며 뒤의 것이 더 중요했다고 추정한다. 3절의 고정가 모드와 5.2절의 협상 피로는 이 결과에서 나왔다.")

# ---------------------------------------------------------------- 3
H1("3 설계")
H2("3.1 대타 경매 절차")
P("그림 1은 대타 경매의 흐름이다. ① 요청자가 근무를 등록한다. 기본 급여는 사업주가 주는 금액으로 고정되고, 서버는 최저임금(2026년 "
  "시간급 10,320원) × 근무시간 미만이면 등록을 막는다. 요청자는 처음 추가 보상, 모집 마감, 제안 허용 여부를 정하고, 지원자에게 "
  "보이지 않는 추가 보상 상한(maxExtra)을 따로 둘 수 있다. ② 근무자는 추가 보상 금액을 비공개로 제안한다. 기본 급여는 지원자가 "
  "바꿀 수 없고, 제안을 허용하지 않는 요청에는 처음 추가 보상 그대로만 지원할 수 있다(고정가 모드). ③ 요청자와 근무자는 지원서마다 "
  "1:1로 협상한다. 요청자는 역제안하고, 근무자는 재제안·수락·거절·철회할 수 있다. 역제안과 합의 금액은 상한을 넘을 수 없고, 마감 뒤에는 "
  "새 지원과 금액 변경이 막힌다.")
FIGURE_PARA(12.5)
CAPTION("그림 1. 대타 경매 흐름. 기본 급여는 고정되고 추가 보상만 비공개 제안·1:1 협상으로 정해진다.")
P("④ 요청자가 공유 링크를 보내면 사업주는 간편 인증 뒤 여러 지원자를 승인하거나 전원 거절한다. 사업주 승인 화면(S10)에는 추가 보상 금액과 "
  "연락처가 나오지 않고 이름은 가려서 보인다. 근무 조건이 바뀌면 승인은 다시 대기로 돌아간다. ⑤ 요청자는 사업주가 승인한 사람 중에서만 "
  "한 명을 고른다. 최저가 자동 낙찰은 없다. ⑥ 고른 근무자가 조건에 동의하고 요청자가 추가 보상을 예치(에스크로)해야 거래가 확정된다. "
  "해커톤 MVP에서 예치는 모의 동작이다. ⑦ 확정된 거래는 시세판에 집계로만 반영된다.")

H2("3.2 누가 무엇을 보는가")
P("표 1은 대타 경매의 공개 범위다. 근무자 사이의 비공개와 시세판의 집계 공개는 서버 API가 강제한다. 남의 요청의 지원서·협상 내역은 403 private_bid로 막고, "
  "시세 조회(/api/market)는 확정·완료 거래의 평균과 최근 체결가만 낸다. 사업주에게 금액을 숨기고 이름을 가리는 것은 현재 승인 화면이 처리한다(5.6절).")
CAPTION("표 1. 대타 경매의 공개 범위")
TABLE(["보는 사람", "자기 제안", "다른 근무자의 제안", "요청자 상한", "시세판", "강제 위치"],
      [["근무자(지원자)", "봄", "볼 수 없음\n(지원자 수만)", "볼 수 없음", "확정 거래 집계", "서버 API"],
       ["요청자", "—", "자기 요청의 제안 전부", "봄(본인 것)", "확정 거래 집계", "서버 API"],
       ["사업주(공유 링크)", "—", "금액 비표시,\n이름 가림", "볼 수 없음", "확정 거래 집계", "승인 화면(S10)"],
       ["그 밖의 사용자", "—", "볼 수 없음\n(지원자 수만)", "볼 수 없음", "확정 거래 집계", "서버 API"]],
      [1700, 1150, 1950, 1350, 1700, 1788])

H2("3.3 긴급 대비 인력: 사업주 역경매")
P("두 번째 시장은 방향이 반대다. 근무자가 대기 가능 시간을 올리면 여러 사업주가 대기 시간, 대기 보상, 호출 조건, 실제 근무 보상을 제안하고, "
  "근무자가 비교해 하나를 고른다. 하나를 수락하면 같은 등록에 들어온 나머지 제안은 자동으로 거절된다. 계약이 확정되면 호출되지 않아도 약정 "
  "대기 보상을 준다(PRD 5.1). 현재 구현은 비공개를 대타 입찰에만 걸고 대기 제안 "
  "목록은 데모 편의상 공개로 두었다(API.md).")

# ---------------------------------------------------------------- 4
H1("4 설계 근거 분석")
H2("4.1 설계 선택과 근거")
P("표 2는 설계 선택마다 근거가 된 초록 문장을 붙인 것이다. 근거 논문 칸이 ‘없음’인 행은 설계 판단이다.")
T2 = [
    ["근무자끼리 제안 금액을 비공개로 함", "Andersson 외 (2013) " + c("sealed"),
     "“" + q("the sealed bid mechanism performs weakly better in all of the investigated measures") + "”",
     "실험에서 비공개 입찰은 공개 오름 경매보다 못하지 않았다. 다품목 실험이므로 유추로만 쓴다."],
    ["공개 오름 경매를 쓰지 않음", "Andersson 외 (2013) " + c("sealed"),
     "“" + q("the performance of the ascending auction is increasing over time, whereas the sealed bid auction shows no such tendency") + "”",
     "공개 오름 경매는 성과가 시간이 갈수록 좋아졌다. 크리스마스 대타가 사용자마다 드문 거래라 그 이점이 작다는 것은 설계 판단이다."],
    ["요청자가 승인된 지원자 중 직접 선택", "Engelbrecht-Wiggans 외 (2007) " + c("buyer"),
     "“" + q("the “buyer-determined” mechanism increases the buyer's welfare only as long as enough suppliers compete") + "”",
     "경력·적합성까지 보고 고르는 방식은 지원자가 충분할 때만 요청자에게 유리하다. 조건부 근거다."],
    ["모집 마감 필수, 근무 전으로 제한", "Hong 외 (2018) " + c("entry"),
     "“" + q("auctions with a longer duration and a longer description attract more bids, but they also attract more low quality bidders") + "”",
     "마감을 길게 잡으면 지원은 늘지만 성사율이 떨어질 수 있다. IT 외주 자료라 차이가 있다."],
    ["경매와 함께 고정가 모드(제안 불가)를 둠", "Einav 외 (2018) " + c("posted"),
     "“" + q("a trade-off between competitive price discovery and convenience") + "”",
     "경매는 가격 발견을, 고정가는 편의를 준다. 둘 중 하나를 강요하지 않고 요청자가 고른다."],
    ["추가 보상을 가격으로 정함", "Mas·Pallais (2017) " + c("mas"),
     "“" + q("a tail of workers with high valuations") + "”",
     "일정 평가가 고르지 않다는 배경. 크리스마스 대타를 직접 다룬 결과는 아니다."],
    ["시세판은 체결가 집계만 공개, 금액 비공개로 가격 깎기 경쟁 완화·보수 사생활 보호", "없음", "—",
     "설계 판단. 초록 근거가 없고 효과를 측정하지 않았다."],
    ["1:1 협상, 사업주 화면의 금액 비표시·이름 가림, 추가 보상 예치", "없음", "—",
     "설계 판단. 초록 근거가 없다."],
    ["긴급 대비 인력: 사업주들이 대기 보상을 제안하고 근무자가 고름", "Engelbrecht-Wiggans 외 (2007) " + c("buyer"),
     "“" + q("the “buyer-determined” mechanism increases the buyer's welfare only as long as enough suppliers compete") + "”",
     "역할을 뒤집은 유추다. 고르는 쪽인 근무자는 제안하는 사업주가 충분할 때만 이득을 본다고 볼 수 있다."],
]
CAPTION("표 2. 설계 선택과 근거")
TABLE(["설계 선택", "근거 논문", "원문 인용", "해석"], T2, [1750, 1450, 3238, 3200])

H2("4.2 네 가지 대안과의 비교")

P("**공개 경매.** 2.2절의 실험에서 비공개 입찰은 모든 지표에서 같거나 나았고, 공개 오름 경매는 성과가 시간이 갈수록 좋아졌다 " + c("sealed") + ". "
  "한 사람이 일 년에 한 번 쓰는 크리스마스 대타에서는 이런 개선을 기대하기 어렵다. "
  "다만 크리스마스 대타가 드문 거래라는 전제는 설계 판단이다. 공개 경매가 지원자끼리 금액을 드러내 보수 사생활을 해친다는 점도 설계 판단이다. "
  "거래소 메타포는 개별 호가 대신 확정 거래 집계(시세판)로 남긴다.")
P("**고정가 게시.** Einav 등은 경매와 고정가를 가격 발견과 편의의 맞바꿈으로 보고, 온라인 판매자가 고정가로 옮겨 간 주된 원인을 경매에 대한 상대 수요 하락으로 추정했다 " + c("posted") + ". "
  "그래도 경매를 두는 이유는 일정에 대한 평가가 사람마다 크게 다를 수 있다는 1절의 배경 "
  + c("mas") + "에 기댄 설계 판단이다. 그래서 제안 불가 요청(고정가 모드)도 함께 둔다.")
P("**선착순.** 선착순을 대타 보상 형식으로 비교한 논문은 근거 목록에 없다. US20080275754A1은 빈 근무 제안을 순서대로 보내고 먼저 수락한 사람을 "
  "배정하는 방식을 공개했다 " + c("pat754") + ". 선착순은 빠르지만 가격도 적합성도 반영하지 못한다. 2.3절의 결과에 따르면 지원자가 적을 때는 "
  "구매자 선택보다 가격 기준 방식이 낫지만, 이는 비용과 품질의 상관이 낮을 때의 결과다 " + c("buyer") + ". 이 결과가 선착순을 직접 지지하지는 않는다. 지원자가 적은 요청에서 고정가 모드와 빠른 "
  "확정을 쓰자는 것은 설계 판단이다.")
P("**사업주 배정.** 추가 보상을 내는 사람은 요청자이므로, 사업주가 대타를 정하면 돈을 내는 사람과 고르는 사람이 갈린다. 이 서비스는 사업주에게 "
  "승인권(거부권)을 주고 마지막 선택은 요청자에게 둔다. 관리자가 직접 고르는 방식은 US20080046305A1에 이미 있다 " + c("pat305") + ". 사업주 배정을 택하지 않은 이유는 모두 설계 판단이다.")

# ---------------------------------------------------------------- 5
H1("5 한계와 위험")
P("**5.1 지원자가 적을 때.** 요청자 직접 선택은 지원자가 충분할 때만 요청자에게 유리하고, 공급자가 적고 비용과 품질의 상관이 낮으면 가격 기준 방식이 낫다 " + c("buyer") +
  ". 크리스마스 하루, 매장 하나 단위의 요청에는 지원자가 몇 명뿐일 수 있다. 대타 시장에서 비용과 품질의 상관이 어떤지는 알지 못한다. "
  "지원자 수에 따라 형식을 바꾸는 규칙은 아직 없다.")
P("**5.2 협상 피로.** 경매가 줄어든 주된 이유는 경매에 대한 상대 수요 하락이었다 " + c("posted") + ". 1:1 협상은 오갈수록 "
  "시간을 쓴다. 마감, 비공개 상한, 고정가 모드로 부담을 줄이려 했지만 효과는 측정하지 않았다.")
P("**5.3 긴 마감.** Hong 등은 경매 기간이 길수록 입찰은 늘지만 경험이 적은 입찰자가 늘어 계약·완료 확률이 낮아진다고 보고했다 " + c("entry") + ". 크리스마스 "
  "대타는 미리 모집할 수 있어 마감이 길어지기 쉽다. 다만 이 자료는 IT 외주 시장이라 시간제 대타와 입찰자 구성이 다르다.")
P("**5.4 Andersson 등(2013) 실험의 범위.** 이 실험은 다품목 경매에서 두 형식이 같은 최소 왈라스 균형 가격을 찾고 정직한 선호 공개가 균형인 조건을 다룬다 " + c("sealed") + ". 우리 "
  "대타 경매는 한 근무를 두고 비공개 제안을 받은 뒤 1:1 협상과 요청자 선택을 거치므로 이 실험의 어느 형식과도 같지 않다. 정직한 입찰이 균형이라는 "
  "성질도 주장하지 않는다. ‘weakly better’는 같거나 낫다는 뜻이라 어떤 지표에서는 차이가 없었을 수 있고, 초록만 읽어 차이의 크기도 모른다. 실험실 결과이기도 하다.")
P("**5.5 논문 근거가 없는 주장.** 금액을 숨기면 근무자끼리 금액을 깎아 내리는 경쟁이 줄어든다는 주장과, 보수를 남에게 보이지 않아 사생활을 지킨다는 주장은 근거 목록의 어느 "
  "초록에도 없다. 둘 다 설계 판단이다.")
P("**5.6 구현 범위.** 서버의 사업주 승인 링크 응답(/api/owner/:token)은 현재 지원자의 제안 금액과 이름을 함께 보내고, 금액을 숨기고 이름을 가리는 일은 승인 화면이 "
  "한다. 표 1의 사업주 행을 서버에서도 강제하려면 이 응답에서 금액을 빼야 한다. 대기 제안 목록은 공개 상태다(3.3절). 예치는 모의 동작이고 실제 수요는 검증하지 않았다(PRD 15절).")

# ---------------------------------------------------------------- 6
H1("6 결론")
P("SOLO EXCHANGE의 대타 경매는 기본 급여를 고정하고 추가 보상만 비공개 제안과 1:1 협상으로 정하며, 사업주 승인을 거쳐 요청자가 직접 고른다. "
  "초록 근거로 말할 수 있는 것은 네 가지다. 비공개 입찰은 공개 오름 경매보다 실험에서 못하지 않았다 " + c("sealed") + ". 요청자 직접 선택은 "
  "지원자가 충분할 때만 유리하다 " + c("buyer") + ". 경매와 고정가는 가격 발견과 편의를 맞바꾸며 " + c("posted") + ", 긴 마감은 성사율을 낮출 수 "
  "있다 " + c("entry") + ". 선착순과 사업주 배정을 택하지 않은 이유, 금액 비공개가 가격 깎기 경쟁을 줄이고 사생활을 지킨다는 주장은 설계 판단이다. "
  "이 판단들은 실제 거래가 쌓이면 요청당 지원자 수, 협상 횟수, 마감 길이에 따른 성사율로 검증할 수 있다.")

# ---------------------------------------------------------------- 참고문헌
H1("참고문헌")
for i, k in enumerate(ORDER, 1):  # "_" 로 시작하는 항목은 쓰지 않음
    BODY.append(para(f"[{i}] {REFS[k]}", style="Reference"))
unused = {k for k in REFS if not k.startswith("_")} - set(ORDER)
assert not unused, unused

# ================================================================ 패키지
NS = ('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" '
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"')

SECT = ('<w:sectPr><w:footerReference w:type="default" r:id="rIdFtr1"/>'
        '<w:pgSz w:w="11906" w:h="16838"/>'
        '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/>'
        '</w:sectPr>')
document = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document {NS}><w:body>{"".join(BODY)}{SECT}</w:body></w:document>'


def pstyle(sid, name, sz=BODY_SZ, bold=False, before=0, after=120, line=264, align=None, ind=None,
           keep_next=False, outline=None, color=None, italic=False):
    ppr = f'<w:spacing w:before="{before}" w:after="{after}" w:line="{line}" w:lineRule="auto"/>'
    if keep_next:
        ppr = "<w:keepNext/><w:keepLines/>" + ppr
    if ind:
        ppr += ind
    if align:
        ppr += f'<w:jc w:val="{align}"/>'
    if outline is not None:
        ppr += f'<w:outlineLvl w:val="{outline}"/>'
    return (f'<w:style w:type="paragraph" w:styleId="{sid}"><w:name w:val="{name}"/><w:basedOn w:val="Normal"/>'
            f'<w:qFormat/><w:pPr>{ppr}</w:pPr>{rpr(bold=bold, italic=italic, sz=sz, color=color)}</w:style>')


styles = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="{FONT}" w:hAnsi="{FONT}" w:eastAsia="{FONT}" w:cs="{FONT}"/>
<w:sz w:val="{BODY_SZ}"/><w:szCs w:val="{BODY_SZ}"/><w:lang w:val="en-US" w:eastAsia="ko-KR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>
<w:pPr><w:wordWrap w:val="0"/><w:autoSpaceDE w:val="0"/><w:autoSpaceDN w:val="0"/><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr>{rpr(sz=BODY_SZ)}</w:style>
{pstyle("Title", "Title", sz=34, bold=True, before=0, after=120, line=264, align="center")}
{pstyle("Subtitle", "Subtitle", sz=24, before=0, after=120, align="center")}
{pstyle("Byline", "Byline", sz=20, before=0, after=360, align="center", color="404040")}
{pstyle("AbstractHead", "Abstract Heading", sz=BODY_SZ, bold=True, before=0, after=80, align="center", keep_next=True)}
{pstyle("Abstract", "Abstract", sz=BODY_SZ, after=120, align="both", ind='<w:ind w:left="567" w:right="567"/>')}
{pstyle("Keywords", "Keywords", sz=20, after=240, ind='<w:ind w:left="567" w:right="567"/>')}
{pstyle("Heading1", "heading 1", sz=28, bold=True, before=360, after=120, keep_next=True, outline=0)}
{pstyle("Heading2", "heading 2", sz=23, bold=True, before=240, after=80, keep_next=True, outline=1)}
{pstyle("BodyText", "Body Text", sz=BODY_SZ, after=120, align="both", ind='<w:ind w:firstLine="200"/>')}
{pstyle("QuoteEn", "Quote English", sz=BODY_SZ, after=20, line=252, ind='<w:ind w:left="567" w:right="284"/>', italic=False)}
{pstyle("QuoteKo", "Quote Korean", sz=BODY_SZ, after=100, line=252, ind='<w:ind w:left="567" w:right="284"/>')}
{pstyle("TableText", "Table Text", sz=18, after=0, line=252)}
{pstyle("AfterTable", "After Table", sz=8, after=0, line=240)}
{pstyle("Caption", "caption", sz=20, bold=True, before=200, after=80, align="center", keep_next=True)}
{pstyle("Figure", "Figure", sz=BODY_SZ, before=120, after=0, align="center", keep_next=True)}
{pstyle("Reference", "Reference", sz=20, after=80, ind='<w:ind w:left="454" w:hanging="454"/>')}
{pstyle("Footer", "footer", sz=18, after=0, align="center")}
</w:styles>'''

footer = (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr {NS}><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr>'
          f'<w:r>{rpr(sz=18)}<w:fldChar w:fldCharType="begin"/></w:r><w:r>{rpr(sz=18)}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>'
          f'<w:r>{rpr(sz=18)}<w:fldChar w:fldCharType="separate"/></w:r><w:r>{rpr(sz=18)}<w:t>1</w:t></w:r>'
          f'<w:r>{rpr(sz=18)}<w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>')

settings = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
            '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            '<w:defaultTabStop w:val="800"/><w:characterSpacingControl w:val="doNotCompress"/>'
            '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>'
            '</w:settings>')

content_types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>'''

root_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>'''

doc_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
<Relationship Id="rIdFtr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
<Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/figure1_flow.png"/>
</Relationships>'''

now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
core = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>비공개 입찰로 크리스마스 대타 보상을 정하는 이유</dc:title><dc:creator>SOLO EXCHANGE 팀</dc:creator><dc:language>ko-KR</dc:language>
<dcterms:created xsi:type="dcterms:W3CDTF">{now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">{now}</dcterms:modified>
</cp:coreProperties>'''
app = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
       '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>build_paper.py</Application></Properties>')

with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", content_types)
    z.writestr("_rels/.rels", root_rels)
    z.writestr("word/document.xml", document)
    z.writestr("word/styles.xml", styles)
    z.writestr("word/settings.xml", settings)
    z.writestr("word/footer1.xml", footer)
    z.writestr("word/_rels/document.xml.rels", doc_rels)
    z.write(FIGURE, "word/media/figure1_flow.png")
    z.writestr("docProps/core.xml", core)
    z.writestr("docProps/app.xml", app)

print(f"ok: {OUT}  인용문 {len(QUOTES_USED)}개 원문 대조 통과, 참고문헌 {len(ORDER)}개")
