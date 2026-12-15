"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { AlertCircle, Info, Loader2, Pencil, RefreshCw, RotateCw, Sparkles } from "lucide-react";
import { generate } from "@/lib/api";
import { toContext } from "@/lib/domain/context";
import { MAX_FOLLOWUP_ROUNDS } from "@/lib/domain/stages";
import { summaryStale } from "@/lib/domain/summary";
import type { StageId } from "@/lib/domain/types";
import { getStore, useAppStore } from "@/lib/store/useAppStore";
import { runTask, useTask } from "@/lib/store/useTaskRunner";
import AutoTextarea from "@/components/ui/AutoTextarea";
import Button from "@/components/ui/Button";
import { REVEAL_BUTTON, RevealLabel } from "@/components/ui/RevealLabel";
import { confirmAction } from "@/components/ui/ConfirmDialog";

/** 단계가 끝날 때 보여주는 "AI가 이해한 내용". 사용자가 고치면 사실 교정으로 원고에 반영된다.
 *  답을 고쳐 요약과 달라지면 아랫줄이 [요약 다시 만들기]로 바뀐다 (2026-12-10 사용자 결정: 버튼은 늘 하나) */
export default function SummaryCard({ experienceId, stage, summary, edited, commitRef }: {
  experienceId: string;
  stage: StageId;
  summary: string;
  edited: boolean;
  /** 고치는 중에 다음 단계로 넘어가도 고친 글을 잃지 않게, 부모가 저장을 부를 수 있다 */
  commitRef?: RefObject<(() => void) | null>;
}) {
  const editStageSummary = useAppStore((s) => s.editStageSummary);
  const stale = useAppStore((s) => {
    const log = s.experiences[experienceId]?.interview.stages[stage];
    return !!log && summaryStale(log);
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(summary);
  // 방금 다시 만들었는지 (아랫줄 첫 문장만 바뀜, 저장하지 않음)
  const [fresh, setFresh] = useState(false);

  const taskKey = `${experienceId}:resummary:${stage}`;
  const status = useTask(taskKey);
  const busy = status?.state === "loading";

  const save = () => {
    if (draft.trim() && draft !== summary) editStageSummary(experienceId, stage, draft.trim());
    setEditing(false);
  };

  useEffect(() => {
    if (!commitRef) return;
    commitRef.current = editing ? save : null;
    return () => {
      commitRef.current = null;
    };
  });

  // 고치기를 열면 글 상자로, 닫으면 [수정] 버튼으로 키보드 위치를 옮긴다
  const moved = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const regenRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (editing ? boxRef.current?.querySelector("textarea") : editRef.current)?.focus({ preventScroll: true });
  }, [editing]);
  const setMode = (next: boolean) => {
    moved.current = true;
    setEditing(next);
  };

  // 다시 만들기가 끝나면 사라진 버튼 대신 [수정]으로 키보드 위치를 옮긴다 (버튼을 누른 채였을 때만)
  const followFocus = useRef(false);
  useEffect(() => {
    if (!followFocus.current || busy || stale) return;
    followFocus.current = false;
    if (!status) editRef.current?.focus({ preventScroll: true });
  }, [busy, stale, status]);

  const regenerate = async () => {
    if (
      edited &&
      !(await confirmAction({
        title: "요약을 새로 만들까요?",
        body: "직접 고친 요약은 사라지고, 고친 답으로 새 요약을 만들어요.",
        confirmLabel: "새로 만들기",
        tone: "primary",
      }))
    )
      return;
    followFocus.current = document.activeElement === regenRef.current || document.activeElement === document.body;
    void runTask(taskKey, async () => {
      const exp = getStore().experiences[experienceId];
      const context = toContext(exp);
      // 예전 요약에 끌려가지 않게 이 단계 요약은 빼고 보낸다. 추가 질문 없이 요약만 받는다
      context.history = context.history.map((h) => (h.stage === stage ? { ...h, summary: null, summaryEdited: false } : h));
      const r = await generate("followup", { context, stage, followupCount: MAX_FOLLOWUP_ROUNDS, forceComplete: true });
      getStore().replaceStageSummary(experienceId, stage, r.summary);
      setFresh(true);
    });
  };

  // 평소 아이콘만, 올리면 글자 (STAR 원고 블록의 [수정]과 같은 공통 규칙 ui/RevealLabel, 2026-12-15 사용자 결정)
  const editButton = (
    <Button ref={editRef} variant="ghost" size="sm" className={`shrink-0 ${REVEAL_BUTTON}`} aria-label="요약 수정" onClick={() => { setDraft(summary); setMode(true); }}>
      <Pencil className="size-3.5" aria-hidden />
      <RevealLabel>수정</RevealLabel>
    </Button>
  );

  let footer;
  if (busy) {
    footer = (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p role="status" className="flex items-start gap-1.5 text-sm text-ink-soft">
          <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-primary-text" aria-hidden />
          고친 답으로 다시 이해하는 중이에요…
        </p>
        <Button variant="secondary" size="sm" disabled className="max-sm:w-full">
          <RefreshCw className="size-4" aria-hidden />
          요약 다시 만들기
        </Button>
      </div>
    );
  } else if (status?.state === "error") {
    footer = (
      <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="flex items-start gap-1.5 text-sm text-danger-text">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {status.message}
        </p>
        {status.retryable && (
          <Button variant="secondary" size="sm" className="max-sm:w-full" onClick={status.retry}>
            <RotateCw className="size-4" aria-hidden />
            다시 시도
          </Button>
        )}
      </div>
    );
  } else if (stale) {
    footer = (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="flex items-start gap-1.5 text-sm text-ink">
          <Info className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden />
          답변을 고쳤어요. AI가 이해한 내용도 고친 답에 맞출까요?
        </p>
        <Button ref={regenRef} variant="secondary" size="sm" className="text-primary-text max-sm:w-full" onClick={regenerate}>
          <RefreshCw className="size-4" aria-hidden />
          요약 다시 만들기
        </Button>
      </div>
    );
  } else {
    footer = (
      <div className="mt-2 flex items-center justify-between gap-2">
        <p role={fresh ? "status" : undefined} className="text-sm text-ink-soft">
          {fresh ? "고친 답에 맞춰 새로 만들었어요. 틀린 곳이 있으면 고쳐 주세요." : "틀린 곳이 있으면 고쳐 주세요. 고친 내용이 원고에 반영돼요."}
        </p>
        {editButton}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-primary-soft-line bg-primary-soft px-4 py-4">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <p className="flex items-center gap-2 self-center font-semibold text-primary-text">
          <Sparkles className="size-4" aria-hidden />
          AI가 이해한 내용
        </p>
        {/* 배지가 아니라 글자로 (2026-12-10 사용자 결정) */}
        {edited && <span className="text-sm text-ink-soft">· 직접 수정함</span>}
      </div>
      {editing ? (
        <div ref={boxRef} className="mt-3 space-y-2">
          <AutoTextarea value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="AI가 이해한 내용 수정" minRows={3} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setDraft(summary); setMode(false); }}>
              취소
            </Button>
            <Button size="sm" onClick={() => { moved.current = true; save(); }}>저장</Button>
          </div>
        </div>
      ) : (
        <>
          <p aria-busy={busy || undefined} className={`mt-2 whitespace-pre-wrap leading-relaxed text-ink transition-opacity duration-150 ${busy ? "opacity-40" : ""}`}>
            {summary}
          </p>
          {footer}
        </>
      )}
    </div>
  );
}
