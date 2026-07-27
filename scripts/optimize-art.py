"""
원본 PNG(장당 7~10MB)를 웹용 WebP로 변환한다.
시나리오 가이드 §10 목표: 전체 합계 1.5MB 이하.

  python scripts/optimize-art.py

원본은 사진/ 에 그대로 둔다. 이 스크립트는 public/art/ 만 덮어쓴다.
"""
import io
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "사진")
OUT = os.path.join(ROOT, "public", "art")

# (원본 파일명, 출력 이름, 최대 긴 변, 품질)
JOBS = [
    ("윤세리 (34세, 프리랜서 작가) - 평정심 90.png", "yoon", 720, 78),
    ("백도훈 (47세, 건설 하도급 대표) - 평정심 60.png", "baek", 720, 78),
    ("차미경 (61세, 산장 조리관리인) - 평정심 80.png", "cha", 720, 78),
    ("④ 민재우 (26세, 오정한의 조카도박꾼) - 평정심 70.png", "minu", 720, 78),
    ("게임 시작 그림 산장 전체 사진.png", "lodge", 1280, 74),
    ("시신 발견 현장.png", "boiler", 1280, 74),
    ("시신 발견 컷 - 폴리스 라인.png", "discovery", 1280, 74),
]


def encode(img: Image.Image, quality: int) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=quality, method=6)
    return buf.getvalue()


def main() -> int:
    if not os.path.isdir(SRC):
        print(f"원본 폴더를 찾을 수 없다: {SRC}", file=sys.stderr)
        return 1
    os.makedirs(OUT, exist_ok=True)

    total_in = total_out = 0
    for filename, name, longest, quality in JOBS:
        src = os.path.join(SRC, filename)
        if not os.path.exists(src):
            print(f"  건너뜀 (없음): {filename}")
            continue

        size_in = os.path.getsize(src)
        img = Image.open(src).convert("RGB")
        img.thumbnail((longest, longest), Image.LANCZOS)

        data = encode(img, quality)
        # 초상은 200KB, 배경은 260KB를 넘지 않게 품질을 낮춰가며 재시도한다.
        cap = 200_000 if longest <= 720 else 260_000
        q = quality
        while len(data) > cap and q > 40:
            q -= 6
            data = encode(img, q)

        dst = os.path.join(OUT, f"{name}.webp")
        with open(dst, "wb") as f:
            f.write(data)

        # 최적화 전에 복사해 둔 PNG가 있으면 치운다.
        stale = os.path.join(OUT, f"{name}.png")
        if os.path.exists(stale):
            os.remove(stale)

        total_in += size_in
        total_out += len(data)
        print(
            f"  {name:10s} {size_in/1e6:6.2f}MB -> {len(data)/1024:6.1f}KB"
            f"  q{q}  {img.width}x{img.height}"
        )

    print(f"\n  합계 {total_in/1e6:.1f}MB -> {total_out/1024:.0f}KB")
    if total_out > 1_500_000:
        print("  ! 목표(1.5MB)를 넘었다. 품질을 더 낮추거나 크기를 줄일 것.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
