// 역량 물감 1개. 칼로 바른 물감 그림(public/paint)에서 모양(mask)과 빛·그늘(shade)을 따로 두고,
// 그 사이에 색만 칠한다. 그래서 어떤 색으로 바꿔도 결과 반사광이 그대로 남는다.
// 역량을 구분하는 것은 모양(역량마다 다름)이고 색에는 뜻이 없다.
// 경험이 없는 역량은 "색을 안 탄 물감": 결과 반사광은 그대로, 색만 없는 흰 물감 (경험을 채우면 색이 들어온다).
// 이름·경험 수는 물감 아래에 둔다.
import type { CSSProperties } from "react";
import type { CompetencyId } from "@/lib/domain/types";

/** 물감 그림만 (이름 없음). 크기는 부모 칸에 맞춘다 */
export function PaintShape({ competencyId, color, empty }: { competencyId: CompetencyId; color: string; empty: boolean }) {
  const mask = `url(/paint/${competencyId}-mask.webp)`;
  const fill: CSSProperties = {
    backgroundColor: empty ? undefined : color,
    maskImage: mask,
    WebkitMaskImage: mask,
    maskSize: "100% 100%",
    WebkitMaskSize: "100% 100%",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
  };
  return (
    <span aria-hidden className="paint-shadow absolute inset-0 block">
      {/* 빈 역량의 바탕은 사용자가 고를 수 있는 흰색·회색보다 옅게, 빛·그늘도 조금 낮춘다 (이름을 흐리게·숫자 없음과 함께 구분) */}
      <span className={`absolute inset-0 block ${empty ? "bg-[#dcdce0] opacity-90 dark:bg-[#3d3e43]" : ""}`} style={fill} />
      <img
        src={`/paint/${competencyId}-shade.webp`}
        alt=""
        draggable={false}
        className={`absolute inset-0 size-full select-none ${empty ? "opacity-75" : ""}`}
      />
    </span>
  );
}

export default function PaintBlob({
  competencyId,
  name,
  count,
  color,
  compact = false,
}: {
  competencyId: CompetencyId;
  name: string;
  count: number;
  color: string;
  compact?: boolean;
}) {
  const empty = count === 0;
  return (
    <span className="block">
      <span className="paint relative block aspect-square w-full">
        <PaintShape competencyId={competencyId} color={color} empty={empty} />
      </span>
      {name && (
        <span className={`mt-2.5 flex flex-col items-center text-center ${compact ? "" : "lg:mt-3"}`}>
          <span
            className={`font-semibold leading-tight break-keep ${compact ? "text-[13px]" : "text-[13px] lg:text-[15px]"} ${
              empty ? "text-ink-faint" : "text-ink"
            }`}
          >
            {name}
          </span>
          {!empty && <span className="mt-0.5 text-xs tabular-nums text-ink-faint">{count}개</span>}
        </span>
      )}
    </span>
  );
}
