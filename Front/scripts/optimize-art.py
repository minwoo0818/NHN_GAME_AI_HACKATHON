"""
원본 PNG(장당 6~10MB)를 웹용 WebP로 변환한다.
시나리오 가이드 §10 목표: 전체 합계 1.5MB 이하.

  python scripts/optimize-art.py

원본은 문서/사진/ 에 그대로 둔다. 이 스크립트는 public/art/ 만 덮어쓴다.

## 초상 체계 (에셋 개편)

윤세리·백도훈·차미경은 **평정심 4단계 표정 시트**(2×2)가 있다.
  TL 평온(calm) / TR 초조(guard) / BL 공황(evade) / BR 붕괴(broken)
쿼드런트를 잘라 {id}_{band}.webp 4장을 만든다 — 게임의 평정심 구간과 1:1이다.

백도훈·차미경 시트에는 「평정심 90 - 침착」 라벨이 그림에 박혀 있다.
라벨은 각 패널 좌상단에 있으므로 **상단 13%를 잘라** 없앤다.
차미경 시트는 패널 둘레에 크림색 여백이 있어 사방 인셋도 함께 준다.
윤세리(글씨 삭제 본)는 라벨이 없지만 구도 통일을 위해 같은 크롭을 적용한다.

민재우는 시트가 없다 — 단독 컷 하나로 4구간을 다 쓴다 (코드 쪽 폴백).
"""
import io
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.dirname(ROOT), "문서", "사진")
OUT = os.path.join(ROOT, "public", "art")

# 시트 쿼드런트 → 평정심 구간. src/types.ts bandOf 와 순서가 같다.
BANDS = ["calm", "guard", "evade", "broken"]

# 쿼드런트 내부 인셋 기본값 — 라벨(상단)과 크림 여백(사방)을 잘라낸다.
INSET = {"top": 0.13, "side": 0.03, "bottom": 0.035}
# 차미경 시트는 크림 테두리 때문에 패널이 안쪽으로 밀려 있어 더 깊게 판다.
INSET_CHA = {"top": 0.175, "side": 0.05, "bottom": 0.06}

# 기본 초상 (단독 컷). 수첩·엔딩 등 표정이 필요 없는 곳에서 쓴다.
PORTRAITS = [
    ("윤세리 (34세, 프리랜서 작가) - 평정심 90.png", "yoon"),
    ("백도훈 (47세, 건설 하도급 대표) - 평정심 60.png", "baek"),
    ("차미경 (61세, 산장 조리관리인) - 평정심 80.png", "cha"),
    ("민재우 (26세, 오정한의 조카도박꾼) - 평정심 70.png", "minu"),
]

# 표정 시트. 민재우는 없다.
SHEETS = [
    ("윤세리 평정심 글씨 삭제 본(34세, 프리랜서 작가) - 평정심 0~75.png", "yoon"),
    ("백도훈 (47세, 건설 하도급 대표) - 평정심 0~90.png", "baek"),
    ("차미경 (61세, 산장 조리관리인) - 평정심 0~70.png", "cha"),
]

# 배경·장면 컷. 단체샷은 지목 화면의 배경이 된다.
SCENES = [
    ("게임 시작 그림 산장 전체 사진.png", "lodge"),
    ("시신 발견 현장.png", "boiler"),
    ("시신 발견 컷 - 폴리스 라인.png", "discovery"),
    ("단체샷.png", "group"),
]


def encode(img: Image.Image, quality: int) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=quality, method=6)
    return buf.getvalue()


def save(img: Image.Image, name: str, longest: int, quality: int, cap: int) -> int:
    img = img.convert("RGB")
    img.thumbnail((longest, longest), Image.LANCZOS)
    data = encode(img, quality)
    q = quality
    while len(data) > cap and q > 40:
        q -= 6
        data = encode(img, q)
    with open(os.path.join(OUT, f"{name}.webp"), "wb") as f:
        f.write(data)
    print(f"  {name:14s} {len(data) / 1024:6.1f}KB  q{q}  {img.width}x{img.height}")
    return len(data)


def quadrant(sheet: Image.Image, qx: int, qy: int, inset: dict) -> Image.Image:
    w, h = sheet.size
    px, py = (qx * w) // 2, (qy * h) // 2
    panel = sheet.crop((px, py, px + w // 2, py + h // 2))
    pw, ph = panel.size
    return panel.crop(
        (
            int(pw * inset["side"]),
            int(ph * inset["top"]),
            int(pw * (1 - inset["side"])),
            int(ph * (1 - inset["bottom"])),
        )
    )


def main() -> int:
    if not os.path.isdir(SRC):
        print(f"원본 폴더를 찾을 수 없다: {SRC}", file=sys.stderr)
        return 1
    os.makedirs(OUT, exist_ok=True)

    total = 0
    missing = []

    print("· 기본 초상")
    for filename, name in PORTRAITS:
        path = os.path.join(SRC, filename)
        if not os.path.exists(path):
            missing.append(filename)
            continue
        total += save(Image.open(path), name, 720, 78, 200_000)

    print("· 표정 시트 → 평정심 4구간")
    for filename, name in SHEETS:
        path = os.path.join(SRC, filename)
        if not os.path.exists(path):
            missing.append(filename)
            continue
        sheet = Image.open(path)
        inset = INSET_CHA if name == "cha" else INSET
        for i, band in enumerate(BANDS):
            qx, qy = i % 2, i // 2  # TL→TR→BL→BR
            total += save(
                quadrant(sheet, qx, qy, inset), f"{name}_{band}", 720, 78, 200_000
            )

    print("· 배경")
    for filename, name in SCENES:
        path = os.path.join(SRC, filename)
        if not os.path.exists(path):
            missing.append(filename)
            continue
        total += save(Image.open(path), name, 1280, 74, 260_000)

    print(f"\n  합계 {total / 1024:.0f}KB")
    if missing:
        print("  ! 원본 없음:")
        for m in missing:
            print(f"    - {m}")
        return 1
    if total > 1_500_000:
        print("  ! 목표(1.5MB)를 넘었다. 품질을 더 낮추거나 크기를 줄일 것.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
