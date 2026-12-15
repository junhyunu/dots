"use client";
import type { ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { STAGES } from "@/lib/domain/stages";
import type { Experience } from "@/lib/domain/types";
import DoneAnswers from "./DoneAnswers";
import SummaryCard from "./SummaryCard";
import ActiveStage from "./ActiveStage";
import FinalCheck from "./FinalCheck";

type StepState = "done" | "active" | "pending";

/* 질문 단계 진행선 (2026-12-10 사용자 결정, 멘토링 "큰 탭과 같은 무게" 피드백):
   따로 된 가로 진행 표시 대신, 단계 카드 왼쪽의 세로선과 점이 진행을 보여 준다.
   점 = 끝남 회색 / 지금 잉크색(+ 옅은 테두리) / 남음 빈 점. 남은 단계는 이름만 비활성화 색으로 이어 쓴다.
   점 높이(--dy)는 카드 첫 줄 가운데: 끝난 카드 머리 44px의 절반, 진행 중 카드는 안쪽 여백 + 단계 이름 줄의 절반 */
function Step({ state, first, last, dy, children }: { state: StepState; first: boolean; last: boolean; dy: string; children: ReactNode }) {
  return (
    <li aria-current={state === "active" ? "step" : undefined} className={`flex gap-2.5 sm:gap-3.5 ${dy}`}>
      <div aria-hidden className="relative w-3 shrink-0">
        {!first && <span className={`absolute top-0 left-[5.5px] h-(--dy) w-px ${state === "pending" ? "bg-line" : "bg-ink-faint"}`} />}
        {!last && <span className={`absolute top-(--dy) bottom-0 left-[5.5px] w-px ${state === "done" ? "bg-ink-faint" : "bg-line"}`} />}
        <span
          className={`absolute top-[calc(var(--dy)-5px)] left-px size-2.5 rounded-full border-[1.5px] ${
            state === "done"
              ? "border-ink-faint bg-ink-faint"
              : state === "active"
                ? "border-ink bg-ink shadow-[0_0_0_3px_var(--color-line-strong)]"
                : "border-line-strong bg-bg"
          }`}
        />
      </div>
      <div className={`min-w-0 flex-1 ${last ? "" : state === "pending" ? "pb-1.5" : state === "done" ? "pb-2" : "pb-4"}`}>{children}</div>
    </li>
  );
}

// 끝난 단계는 이름만 있는 낮은 카드(머리 44px, 사이 8px)로 지금 단계보다 가볍게 (2026-12-15 사용자 결정, B안)
const DONE_DY = "[--dy:22px]";
const ACTIVE_DY = "[--dy:26px] sm:[--dy:34px]";
const PENDING_DY = "[--dy:12px]";

function PendingName({ name }: { name: string }) {
  return (
    <p className="text-sm leading-6 text-disabled">
      {name}
      <span className="sr-only"> (남은 단계)</span>
    </p>
  );
}

export default function InterviewPanel({ experience }: { experience: Experience }) {
  const { interview, id } = experience;
  const finalState: StepState =
    interview.currentStage === "complete" ? "done" : interview.currentStage === "final_check" ? "active" : "pending";

  return (
    <ol aria-label="질문 단계">
      {STAGES.map((def, i) => {
        const log = interview.stages[def.id];
        const first = i === 0;
        if (log.status === "pending")
          return (
            <Step key={def.id} state="pending" first={first} last={false} dy={PENDING_DY}>
              <PendingName name={def.name} />
            </Step>
          );
        if (log.status === "active")
          return (
            <Step key={def.id} state="active" first={first} last={false} dy={ACTIVE_DY}>
              <ActiveStage experience={experience} stage={def.id} />
            </Step>
          );

        // 끝난 단계: 접어 두고, 펼치면 요약을 맨 위에, 답은 접힌 묶음으로 (펼쳐서 고치기)
        // 접힌 머리는 단계 이름만 (요약은 펼친 상자·STAR 원고와 겹쳐서), 머리와 내용은 선 없이 여백으로 나눈다 (2026-12-15 사용자 결정)
        return (
          <Step key={def.id} state="done" first={first} last={false} dy={DONE_DY}>
            <details className="group rounded-2xl border border-line bg-surface">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-1.5 sm:px-6 [&::-webkit-details-marker]:hidden">
                <Check className="size-4 shrink-0 text-primary-text" aria-hidden />
                <span className="min-w-0 flex-1 font-semibold">
                  {def.name}
                  <span className="sr-only"> (완료)</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-ink-faint transition-transform duration-150 group-open:rotate-180" aria-hidden />
              </summary>
              <div className="space-y-6 px-4 pt-1 pb-5 sm:px-6">
                {log.summary && <SummaryCard experienceId={id} stage={def.id} summary={log.summary} edited={log.summaryEdited} />}
                <DoneAnswers experienceId={id} rounds={log.rounds} />
              </div>
            </details>
          </Step>
        );
      })}

      {/* 6번째 = 전체 점검. 카드 머리가 진행 중 단계와 같아 점 높이도 같다. 빈틈이 없어 지나간 점검은 끝난 카드와 같은 한 줄 */}
      <Step
        state={finalState}
        first={false}
        last
        dy={finalState === "pending" ? PENDING_DY : finalState === "done" && !interview.finalCheck?.length ? DONE_DY : ACTIVE_DY}
      >
        {finalState === "pending" ? <PendingName name="점검" /> : <FinalCheck experience={experience} />}
      </Step>
    </ol>
  );
}
