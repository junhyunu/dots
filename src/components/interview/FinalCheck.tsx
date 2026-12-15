"use client";
// 5단계가 끝난 뒤 한 번만 하는 전체 점검. 물을 것이 없으면 바로 원고 단계로 넘어간다.
import { Check, CheckCircle2, FileText } from "lucide-react";
import { generate } from "@/lib/api";
import { toContext } from "@/lib/domain/context";
import { MAX_FINAL_CHECK_QUESTIONS } from "@/lib/domain/stages";
import type { Experience } from "@/lib/domain/types";
import { getStore, useAppStore } from "@/lib/store/useAppStore";
import { useAutoTask } from "@/lib/store/useTaskRunner";
import Button from "@/components/ui/Button";
import TaskState from "@/components/ui/TaskState";
import RoundCard from "./RoundCard";
import { useStageFollow } from "./useStageFollow";

export default function FinalCheck({ experience }: { experience: Experience }) {
  const { id, interview } = experience;
  const submitRound = useAppStore((s) => s.submitRound);
  const finishFinalCheck = useAppStore((s) => s.finishFinalCheck);
  const active = interview.currentStage === "final_check";
  const round = interview.finalCheck?.[0];
  // 단계 질문과 같은 규칙: 답을 하나라도 쓰거나 "기억 안 남"을 눌러야 제출 (아니면 [건너뛰고]로 넘긴다)
  const canSubmit = !!round && round.items.some((i) => i.skipped || i.answer.trim());
  const sectionRef = useStageFollow(!!round && active);

  const status = useAutoTask(`${id}:final_check`, active && interview.finalCheck === null, async () => {
    const exp = getStore().experiences[id];
    const r = await generate("final_check", { context: toContext(exp) });
    const qs = r.questions.slice(0, MAX_FINAL_CHECK_QUESTIONS);
    if (qs.length === 0) getStore().markFinalCheckEmpty(id);
    else getStore().addRound(id, "final_check", "final_check", qs);
  });

  const finish = (closedByUser: boolean) => {
    if (round) submitRound(id, round.id, closedByUser);
    finishFinalCheck(id);
  };

  // 물을 빈틈이 없어 그냥 지나간 점검은 끝난 단계 카드와 같은 한 줄로 (큰 제목 없이, 2026-12-15 사용자 결정)
  if (interview.currentStage === "complete" && !round)
    return (
      <section aria-labelledby="final-check" className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-surface px-4 py-1.5 sm:px-5">
        <Check className="size-4 shrink-0 text-ink-faint" aria-hidden />
        <h2 id="final-check" className="shrink-0 font-semibold">
          전체 점검<span className="sr-only"> (완료)</span>
        </h2>
        <p className="min-w-0 text-sm text-ink-soft">더 여쭤볼 빈틈이 없었어요</p>
      </section>
    );

  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby="final-check" className="scroll-mt-[calc(var(--top-offset)+5rem)] rounded-xl border border-line bg-surface p-4 focus:outline-none sm:p-5 lg:scroll-mt-[calc(var(--top-offset)+2rem)]">
      <header className="mb-5">
        <p className="text-sm font-semibold text-primary-text">전체 점검</p>
        <h2 id="final-check" className="mt-0.5 text-lg font-bold sm:text-xl">
          원고를 쓰기 전에 마지막으로 확인할게요
        </h2>
      </header>

      <TaskState status={status} loadingText="단계 사이에 빠진 연결이 없는지 살펴보고 있어요" inCard />

      {round && (
        <>
          <RoundCard experienceId={id} round={round} label="단계를 넘나드는 빈틈만 여쭤요" />
          {active && (
            // 키보드 순서가 보이는 순서와 같도록 건너뛰기를 자리마다 따로 둔다 (휴대폰 = 제출 아래, PC = 제출 왼쪽)
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" className="max-sm:hidden" onClick={() => finish(true)}>
                건너뛰고 원고 만들기
              </Button>
              <Button disabled={!canSubmit} onClick={() => finish(false)}>
                <FileText className="size-4" aria-hidden />
                답변 제출하고 원고 만들기
              </Button>
              <Button variant="ghost" className="sm:hidden" onClick={() => finish(true)}>
                건너뛰고 원고 만들기
              </Button>
            </div>
          )}
        </>
      )}

      {interview.currentStage === "complete" && (
        <p className="mt-4 flex items-center gap-2 text-ink-soft">
          <CheckCircle2 className="size-4 text-ok" aria-hidden />
          점검을 마쳤어요. 원고는 ‘STAR 원고’ 탭에서 볼 수 있어요.
        </p>
      )}
    </section>
  );
}
