"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Pencil, Plus, RefreshCw, X } from "lucide-react";
import { generate } from "@/lib/api";
import type { StarBlock } from "@/lib/ai/contract";
import { starBody, toContext } from "@/lib/domain/context";
import type { Experience, StarAction, StarDraft } from "@/lib/domain/types";
import { getStore, useAppStore } from "@/lib/store/useAppStore";
import { runTask, useAutoTask, useTask } from "@/lib/store/useTaskRunner";
import AutoTextarea from "@/components/ui/AutoTextarea";
import Button from "@/components/ui/Button";
import TaskState from "@/components/ui/TaskState";
import { confirmAction } from "@/components/ui/ConfirmDialog";

const BLOCKS: { id: StarBlock; letter: string; name: string }[] = [
  { id: "situation", letter: "S", name: "상황" },
  { id: "task", letter: "T", name: "목표" },
  { id: "actions", letter: "A", name: "행동" },
  { id: "result", letter: "R", name: "결과" },
  { id: "learning", letter: "+", name: "배운 점" },
];

async function draftStar(id: string, block?: StarBlock) {
  const exp = getStore().experiences[id];
  const current = exp.star ? starBody(exp.star) : null;
  const r = await generate("star", {
    context: toContext(exp),
    regenerate: block && current ? { block, current } : undefined,
  });
  // 블록 하나만 다시 만들 때는 그 블록만 바꾼다 (나머지는 사용자가 고친 그대로)
  const latest = getStore().experiences[id].star;
  const next = block && latest ? { ...starBody(latest), [block]: r[block] } : r;
  getStore().setStar(id, next);
}

function BlockEditor({ block, star, onDone }: { block: StarBlock; star: StarDraft; onDone: (patch: Partial<StarDraft>) => void }) {
  const [text, setText] = useState(block === "actions" ? "" : (star[block] as string));
  const [actions, setActions] = useState<StarAction[]>(star.actions);
  const kept = actions.filter((a) => a.label.trim() || a.body.trim());
  // 비운 채로는 저장하지 않는다 (AI가 이해한 내용과 같은 규칙)
  const empty = block === "actions" ? kept.length === 0 : !text.trim();
  const patch = (): Partial<StarDraft> => (block === "actions" ? { actions: kept } : { [block]: text.trim() });

  // [저장] 없이 다음 단계·다른 탭으로 가도 고친 글을 잃지 않게, 닫힐 때 저장한다 (비었거나 그대로면 저장하지 않음)
  const pending = useRef<Partial<StarDraft> | null>(null);
  const original = block === "actions" ? JSON.stringify(star.actions) : (star[block] as string);
  pending.current = empty || JSON.stringify(block === "actions" ? kept : text.trim()) === (block === "actions" ? original : JSON.stringify(original.trim())) ? null : patch();
  const done = (p: Partial<StarDraft>) => {
    pending.current = null;
    onDone(p);
  };
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => () => {
    if (pending.current) doneRef.current(pending.current);
  }, []);

  // 열면 첫 입력칸으로 키보드 위치를 옮긴다
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>("textarea, input")?.focus({ preventScroll: true });
  }, []);

  const emptyNote = (
    <p id={`empty-${block}`} role="alert" className="text-sm text-danger-text">
      내용이 비어 있으면 저장할 수 없어요. 그대로 두려면 [취소]를 눌러 주세요.
    </p>
  );

  if (block === "actions") {
    const set = (i: number, patch: Partial<StarAction>) => setActions((a) => a.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    return (
      <div ref={boxRef} className="space-y-4">
        {actions.map((a, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-line p-3">
            <div className="flex items-center gap-2">
              <input
                value={a.label}
                onChange={(e) => set(i, { label: e.target.value })}
                aria-label={`행동 ${i + 1} 소제목`}
                className="min-h-11 flex-1 rounded-lg border border-line-strong px-3 font-semibold focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setActions((x) => x.filter((_, j) => j !== i))}
                aria-label={`행동 ${i + 1} 삭제`}
                className="flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-faint hover:bg-danger-soft hover:text-danger"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <AutoTextarea value={a.body} onChange={(e) => set(i, { body: e.target.value })} aria-label={`행동 ${i + 1} 내용`} minRows={2} />
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={() => setActions((x) => [...x, { label: "", body: "" }])}>
          <Plus className="size-4" aria-hidden />
          행동 추가
        </Button>
        {empty && emptyNote}
        <EditorButtons disabled={empty} noteId={`empty-${block}`} onCancel={() => done({})} onSave={() => done(patch())} />
      </div>
    );
  }

  return (
    <div ref={boxRef} className="space-y-2">
      <AutoTextarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="내용 수정"
        aria-invalid={empty || undefined}
        aria-describedby={empty ? `empty-${block}` : undefined}
        minRows={3}
      />
      {empty && emptyNote}
      <EditorButtons disabled={empty} noteId={`empty-${block}`} onCancel={() => done({})} onSave={() => done(patch())} />
    </div>
  );
}

function EditorButtons({ onCancel, onSave, disabled, noteId }: { onCancel: () => void; onSave: () => void; disabled?: boolean; noteId?: string }) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" size="sm" onClick={onCancel}>취소</Button>
      <Button size="sm" onClick={onSave} disabled={disabled} aria-describedby={disabled ? noteId : undefined}>저장</Button>
    </div>
  );
}

/* 블록의 [수정] [다시 생성]은 평소 아이콘만 (블록 5개 × 버튼 2개의 글자가 원고보다 먼저 보여서, 2026-12-15 사용자 결정).
   마우스를 올리거나 키보드로 오면 그 버튼만 왼쪽으로 늘어나며 글자가 나온다(버튼 묶음이 오른쪽 끝이라 마우스 아래 버튼은 그대로).
   터치 기기는 아이콘만. 화면 읽기 프로그램은 aria-label("상황 직접 수정")로 읽는다 */
const REVEAL_LABEL =
  // 스르륵: 폭은 0.35초 동안 끝에서 천천히 멈추고, 글자는 폭이 조금 열린 뒤 따라 나타난다 (2026-12-15 사용자 요청, 0.15초는 너무 빨랐음)
  // 최대 폭은 가장 긴 글자("다시 생성")에 맞춘다: 너무 넓으면 전환 앞부분에 다 열려 빨라 보인다
  "max-w-0 overflow-hidden whitespace-nowrap opacity-0 motion-reduce:transition-none " +
  "[transition:max-width_350ms_cubic-bezier(0.22,1,0.36,1),padding_350ms_cubic-bezier(0.22,1,0.36,1),opacity_250ms_ease-out_80ms] " +
  "pointer-fine:group-hover/btn:max-w-[4.6em] pointer-fine:group-hover/btn:ps-1.5 pointer-fine:group-hover/btn:opacity-100 " +
  "group-focus-visible/btn:max-w-[4.6em] group-focus-visible/btn:ps-1.5 group-focus-visible/btn:opacity-100";

function BlockCard({ experienceId, block, star }: { experienceId: string; block: (typeof BLOCKS)[number]; star: StarDraft }) {
  const editStar = useAppStore((s) => s.editStar);
  const [editing, setEditing] = useState(false);
  const key = `${experienceId}:star:${block.id}`;
  const status = useTask(key);
  const editRef = useRef<HTMLButtonElement>(null);
  const backToEdit = useRef(false);
  useEffect(() => {
    if (editing || !backToEdit.current) return;
    backToEdit.current = false;
    editRef.current?.focus({ preventScroll: true });
  }, [editing]);

  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-5" aria-labelledby={`blk-${block.id}`}>
      <header className="mb-3 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-primary-soft text-sm font-bold text-primary-text" aria-hidden>
          {block.letter}
        </span>
        <h3 id={`blk-${block.id}`} className="flex-1 font-semibold">{block.name}</h3>
        {!editing && (
          <>
            <Button ref={editRef} variant="ghost" size="sm" className="group/btn gap-0!" onClick={() => setEditing(true)} aria-label={`${block.name} 직접 수정`}>
              <Pencil className="size-3.5" aria-hidden />
              <span className={REVEAL_LABEL}>수정</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="group/btn gap-0!"
              loading={status?.state === "loading"}
              onClick={() => void runTask(key, () => draftStar(experienceId, block.id))}
              aria-label={`${block.name} 다시 생성`}
            >
              {status?.state !== "loading" && <RefreshCw className="size-3.5" aria-hidden />}
              <span className={REVEAL_LABEL}>다시 생성</span>
            </Button>
          </>
        )}
      </header>

      {status?.state === "error" && <div className="mb-3"><TaskState status={status} loadingText="" /></div>}

      {editing ? (
        <BlockEditor
          block={block.id}
          star={star}
          onDone={(patch) => {
            if (Object.keys(patch).length) editStar(experienceId, patch);
            backToEdit.current = true;
            setEditing(false);
          }}
        />
      ) : block.id === "actions" ? (
        <ul className="space-y-3">
          {star.actions.map((a, i) => (
            <li key={i} className="leading-relaxed">
              <span className="font-semibold">{a.label}</span>
              <span className="text-ink-faint"> — </span>
              {a.body}
            </li>
          ))}
        </ul>
      ) : (
        <p className="whitespace-pre-wrap leading-relaxed">{star[block.id] as string}</p>
      )}
    </section>
  );
}

export default function StarPanel({ experience }: { experience: Experience }) {
  const { id, star } = experience;
  const confirmStar = useAppStore((s) => s.confirmStar);
  const canDraft = experience.interview.currentStage === "complete";
  const key = `${id}:star`;
  const status = useAutoTask(key, canDraft && !star, () => draftStar(id));

  // 이 화면에서 원고가 처음 만들어지면 키보드 위치를 "STAR 경험 원고" 제목으로 옮긴다
  const titleRef = useRef<HTMLHeadingElement>(null);
  const waiting = useRef(!star);
  useEffect(() => {
    if (!waiting.current || !star) return;
    waiting.current = false;
    titleRef.current?.focus({ preventScroll: true });
  }, [star]);

  if (!canDraft) return <p className="text-ink-soft">질문을 모두 마치면 원고를 만들어 드려요.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 ref={titleRef} tabIndex={-1} className="text-lg font-bold focus:outline-none sm:text-2xl">STAR 경험 원고</h2>
          {/* 고치기·다시 생성은 블록의 버튼이 보여 주므로 설명은 믿고 써도 된다는 한 문장만 (2026-12-15 사용자 결정) */}
          <p className="mt-1 text-sm text-ink-soft">답변에 없는 수치·성과·감정은 넣지 않았어요.</p>
        </div>
        {star && (
          // 테두리 없는 글자 버튼 (2026-12-10 사용자 결정). 누르는 영역은 그대로(터치 44px·마우스 40px),
          // 마우스를 올리면 보이는 바탕이 아래 카드 끝과 맞게 바깥 여백은 빼지 않는다
          <Button
            variant="ghost"
            size="sm"
            loading={status?.state === "loading"}
            onClick={async () => {
              const ok = !star.edited || (await confirmAction({ title: "원고 전체를 다시 생성할까요?", body: "직접 고친 내용이 사라져요.", confirmLabel: "다시 생성" }));
              if (ok) void runTask(key, () => draftStar(id));
            }}
          >
            {status?.state !== "loading" && <RefreshCw className="size-4" aria-hidden />}
            전체 다시 생성
          </Button>
        )}
      </div>

      <TaskState status={status} loadingText="답변을 바탕으로 STAR 원고를 쓰고 있어요" />

      {star && (
        <>
          {BLOCKS.map((b) => (
            <BlockCard key={b.id} experienceId={id} block={b} star={star} />
          ))}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
            {/* 원고를 직접 고친 적이 있을 때만 (2026-12-15 사용자 결정). 내려받기 안내는 경험 완성 안내에만 둔다 */}
            {experience.status !== "drafting" && star.edited && (
              <p className="text-sm text-ink-faint sm:mr-auto">원고를 고쳤다면 역량 키워드·연결도 다시 생성해 보세요.</p>
            )}
            {experience.status === "drafting" && (
              <Button className="shrink-0 whitespace-nowrap" onClick={() => confirmStar(id)}>
                다음: 역량 연결하기
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
