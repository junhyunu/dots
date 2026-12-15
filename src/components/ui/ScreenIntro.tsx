import type { ReactNode, Ref } from "react";
import { Info } from "lucide-react";

/** 작업 화면 단계(STAR 원고·역량 연결·역량 키워드·스토리) 맨 위의 안내 줄.
 *  제목은 바로 위 단계 탭과 같은 말이라 화면에서는 빼고 화면 읽기 프로그램에만 남긴다.
 *  보이는 것은 ⓘ + 설명 한 줄(15px)이고, 화면 전체에 하는 버튼(예: [전체 다시 생성])이 있으면 같은 줄 오른쪽에 둔다(휴대폰은 아래).
 *  설명은 12px 들여쓴다: 숫자로 맞춘 16px(오른쪽 글자 버튼의 안쪽 여백)는 위 탭 줄·가벼운 ⓘ 때문에 왼쪽이 더 들어가 보여서 눈으로 맞춘 값.
 *  4px은 카드 둥근 모서리 안이라 카드보다 튀어나와 보이지 않는다
 *  (2026-12-15 사용자 결정, 정보 위계 정리. 시안 참고자료/시안/정보위계/3차/) */
export default function ScreenIntro({ title, titleRef, action, children }: {
  /** 화면 읽기 프로그램에만 읽히는 제목 */
  title: string;
  /** 이 화면으로 들어올 때 키보드 위치를 옮길 곳 */
  titleRef?: Ref<HTMLHeadingElement>;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 ref={titleRef} tabIndex={-1} className="sr-only">
        {title}
      </h2>
      {/* 한 줄일 때 높이 44px(버튼과 같은 줄), 아이콘은 첫 줄 가운데 */}
      <p className="flex gap-1.5 py-2.5 ps-3 text-[15px] leading-6 text-ink-soft">
        <Info className="mt-1 size-4 shrink-0" aria-hidden />
        <span>{children}</span>
      </p>
      {/* 휴대폰은 버튼이 아래 줄 왼쪽으로 내려가므로, 버튼 글자(안쪽 여백 16px)를 4px 당겨 안내 줄 12px에 맞춘다 */}
      {action && <div className="max-sm:-ms-1">{action}</div>}
    </div>
  );
}
