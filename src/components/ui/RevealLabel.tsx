import type { ReactNode } from "react";

/* 아이콘 버튼의 글자: 평소 아이콘만, 마우스를 올리거나 키보드로 오면 그 버튼만 왼쪽으로 늘어나며 글자가 스르륵 나온다.
   카드 안 [수정]·[다시 생성]·[다시 쓰기]처럼 반복되거나 내용보다 먼저 눈에 띄는 버튼에 쓴다 (2026-12-15 사용자 결정, STAR 원고·역량 키워드 공통).
   - 버튼에는 REVEAL_BUTTON을 붙이고(기본 간격을 없애 아이콘만일 때 가운데에 오게), 화면 읽기용 aria-label을 꼭 준다
   - 터치 기기는 아이콘만 (마우스 올림이 없어서)
   - 폭은 0.35초 동안 끝에서 천천히 멈추고, 글자는 폭이 조금 열린 뒤 따라 나타난다 (0.15초는 너무 빨랐음, 작업 화면 150~200ms 규칙의 예외)
   - 최대 폭은 가장 긴 글자("다시 생성")에 맞춘다: 너무 넓으면 전환 앞부분에 다 열려 빨라 보인다 */
export const REVEAL_BUTTON = "group/btn gap-0!";

const LABEL =
  "max-w-0 overflow-hidden whitespace-nowrap opacity-0 motion-reduce:transition-none " +
  "[transition:max-width_350ms_cubic-bezier(0.22,1,0.36,1),padding_350ms_cubic-bezier(0.22,1,0.36,1),opacity_250ms_ease-out_80ms] " +
  "pointer-fine:group-hover/btn:max-w-[4.6em] pointer-fine:group-hover/btn:ps-1.5 pointer-fine:group-hover/btn:opacity-100 " +
  "group-focus-visible/btn:max-w-[4.6em] group-focus-visible/btn:ps-1.5 group-focus-visible/btn:opacity-100";

export function RevealLabel({ children }: { children: ReactNode }) {
  return <span className={LABEL}>{children}</span>;
}
