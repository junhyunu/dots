"use client";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Info } from "lucide-react";
import type { QARound } from "@/lib/domain/types";
import RoundCard from "./RoundCard";

/** 끝난 단계의 답 전체. 처음엔 진행 중 단계처럼 접힌 묶음(답변 N개 제출함 + 미리보기)으로 보이고,
 *  [펼쳐서 고치기]를 눌러야 입력 칸이 나온다. 고친 답은 바로 저장된다 (2026-12-10 사용자 결정) */
export default function DoneAnswers({ experienceId, rounds }: { experienceId: string; rounds: QARound[] }) {
  const [expanded, setExpanded] = useState(false);

  // 펼치기·접기 버튼이 서로 바뀌며 사라지므로 키보드로 눌렀을 때만 위치를 옮긴다 (RoundCard와 같음)
  const moved = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const body = bodyRef.current;
    (expanded ? (body?.querySelector("textarea") ?? body?.querySelector("button")) : expandRef.current)?.focus({ preventScroll: true });
  }, [expanded]);
  const toggle = (e: MouseEvent, next: boolean) => {
    moved.current = e.detail === 0;
    setExpanded(next);
  };

  const items = rounds.flatMap((r) => r.items);
  if (!expanded) {
    const answered = items.filter((i) => !i.skipped && i.answer.trim()).length;
    const skipped = items.filter((i) => i.skipped).length;
    return (
      <div className="rounded-lg border border-line bg-subtle p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="size-4 shrink-0 text-ink-faint" aria-hidden />
            답변 {answered}개 제출함
            {skipped > 0 && <span className="ml-1 font-normal text-ink-soft">· 기억 안 남 {skipped}개</span>}
          </p>
          <button
            ref={expandRef}
            type="button"
            onClick={(e) => toggle(e, true)}
            aria-expanded={false}
            className="press -my-2 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-medium text-ink-soft sm:min-h-9"
          >
            펼쳐서 고치기
            <ChevronDown className="size-4" aria-hidden />
          </button>
        </div>
        <ol className="mt-3 space-y-2 text-[15px]">
          {items.map((item, i) => (
            <li key={item.id} className="min-w-0">
              <p className="truncate text-ink-soft">
                <span className="mr-1 tabular-nums">Q{i + 1}.</span>
                {item.question}
              </p>
              <p className="line-clamp-2 text-ink">
                {item.skipped ? <span className="text-ink-soft">기억 안 남</span> : item.answer.trim() || <span className="text-ink-soft">답변 없음</span>}
              </p>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  let n = 0;
  return (
    <div ref={bodyRef} className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-start gap-1.5 text-sm text-ink-soft">
          <Info className="mt-0.5 size-3.5 shrink-0 text-ink-faint" aria-hidden />
          고친 답은 바로 저장돼요. 원고를 다시 만들 때 반영돼요.
        </p>
        <button
          type="button"
          onClick={(e) => toggle(e, false)}
          aria-expanded
          className="press inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-medium text-ink-soft sm:min-h-9"
        >
          접기
          <ChevronUp className="size-4" aria-hidden />
        </button>
      </div>
      {rounds.map((r) => {
        const start = n + 1;
        n += r.items.length;
        return (
          <RoundCard
            key={r.id}
            experienceId={experienceId}
            round={r}
            startNumber={start}
            label={r.kind === "followup" ? "추가 질문" : undefined}
            showSaved
          />
        );
      })}
    </div>
  );
}
