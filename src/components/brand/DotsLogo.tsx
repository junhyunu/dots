import { outfit } from "@/lib/fonts";

// 서비스 이름 로고(2026-12-16 사용자 결정, CLAUDE.md 8절): 소문자 "dots"를 Outfit 600으로 쓰고 o 자리에 칼로 민 물감 점 하나.
// 점 색: 라이트 파랑 #014fc4 / 다크 하늘 #4fb3ea(어두운 바탕에서 파랑이 묻혀서). 그림은 public/brand/dot-light·dot-dark.webp,
// 파비콘 src/app/icon.png도 같은 파랑 점이다 — 점을 바꾸면 셋을 함께 바꾼다.
// 점 그림은 오른쪽이 찢겨 있어 그림 칸이 점보다 넓다: 둥근 몸통(지름 0.6em)이 o 자리에 오도록 그림을 칸 밖으로 조금 내어 놓는다.
const DOT = { w: 0.735, h: 0.683, left: -0.028, top: -0.043 }; // em, 지름 0.6em 칸 기준

function PaintDot() {
  const style = { width: `${DOT.w}em`, height: `${DOT.h}em`, left: `${DOT.left}em`, top: `${DOT.top}em` };
  return (
    <span className="relative mx-[0.035em] inline-block size-[0.6em] translate-y-[0.012em]">
      {/* eslint-disable-next-line @next/next/no-img-element -- 글자 크기(em)에 맞춰 늘고 주는 작은 장식 그림 */}
      <img src="/brand/dot-light.webp" alt="" decoding="async" className="absolute max-w-none dark:hidden" style={style} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/dot-dark.webp" alt="" decoding="async" className="absolute hidden max-w-none dark:block" style={style} />
    </span>
  );
}

/** 서비스 이름: 소문자 "dots"의 o 자리에 물감 점. 화면 읽기 프로그램에는 "Dots"로 읽힌다 */
// large = 홈 상단 바(휴대폰 20px · PC 24px, 사용자 결정 2026-11-01). 작업 화면은 기본(18px) 그대로
export function DotsWordmark({ large = false }: { large?: boolean }) {
  return (
    // 영문과 한글은 크기가 달라 가운데 정렬하면 한글이 떠 보인다 → 글자 아랫선(baseline)에 맞춘다
    <span className={`inline-flex items-baseline ${large ? "gap-2" : "gap-1.5"}`}>
      <span className={`${outfit.className} font-semibold tracking-[-0.025em] ${large ? "text-xl sm:text-2xl" : "text-lg"}`}>
        <span className="sr-only">Dots</span>
        {/* 마우스를 올리거나 키보드로 오면 dots가 차례로 창 위로 빠지고 물감으로 쓴 "닷츠"가 아래에서 올라온다. 모션은 globals.css의 .wm-mask·.wm-out·.wm-in */}
        <span aria-hidden className="wm-mask relative inline-flex items-baseline">
          <span className="wm-out [--i:0]">d</span>
          <span className="wm-out [--i:1]">
            <PaintDot />
          </span>
          <span className="wm-out [--i:2]">t</span>
          <span className="wm-out [--i:3]">s</span>
          {/* 물감 글씨 "닷츠"(파랑 #014fc4 · 하늘 #4fb3ea · 분홍 #F167B2, public/brand/dotsu.webp). 마우스가 있는 기기에서만 보인다 */}
          <span className="absolute top-[0.08em] left-0">
            <span className="wm-in [--i:0]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/dotsu.webp" alt="" decoding="async" className="block h-[0.86em] w-auto max-w-none" />
            </span>
          </span>
        </span>
      </span>
      {/* 마우스가 있는 기기는 글자가 "닷츠"로 바뀌므로 숨기고, 휴대폰에서만 읽는 법으로 남긴다(물감 글씨 말고 회색 글자, 2026-12-16 사용자 결정) */}
      <span className={`wm-label font-sans text-ink-faint ${large ? "text-[13px] sm:text-sm" : "text-xs"}`}>닷츠</span>
    </span>
  );
}
