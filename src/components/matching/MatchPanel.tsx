"use client";
// 이 경험의 역량 연결: 대표 1개 + 보조 최대 2개. AI가 제안하고 사용자가 확인하거나 바꾼다.
// 원고 다음 단계이고, 여기서 정한 역량으로 다음 단계에서 역량 키워드를 만든다.
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { generate } from "@/lib/api";
import { COMPETENCIES } from "@/lib/domain/competencies";
import { starBody } from "@/lib/domain/context";
import { normalizeMatches } from "@/lib/domain/matching";
import { MAX_SECONDARY_COMPETENCIES } from "@/lib/domain/stages";
import type { CompetencyMatch, Experience, MatchRole } from "@/lib/domain/types";
import { getStore, useAppStore } from "@/lib/store/useAppStore";
import { runTask, useAutoTask } from "@/lib/store/useTaskRunner";
import AutoTextarea from "@/components/ui/AutoTextarea";
import Button from "@/components/ui/Button";
import TaskState from "@/components/ui/TaskState";
import { confirmAction } from "@/components/ui/ConfirmDialog";

async function draftMatches(id: string) {
  const exp = getStore().experiences[id];
  if (!exp.star) return;
  const r = await generate("match", { basic: exp.basic, star: starBody(exp.star) });
  getStore().setMatches(id, normalizeMatches(r.matches, exp.star.actions.length));
}

const ROLE_OPTIONS: { value: MatchRole | null; label: string }[] = [
  { value: "primary", label: "대표" },
  { value: "secondary", label: "보조" },
  { value: null, label: "연결 안 함" },
];

const ROLE_RANK = { primary: 0, secondary: 1 } as const;
// 연결한 역량을 위로(대표 → 보조), 연결 안 한 역량은 아래로. 같은 무리 안에서는 역량 7개 순서 그대로
function sortCompetencies(matches: CompetencyMatch[]) {
  const rank = (cid: string) => {
    const m = matches.find((x) => x.competencyId === cid);
    return m ? ROLE_RANK[m.role] : 2;
  };
  return [...COMPETENCIES].sort((a, b) => rank(a.id) - rank(b.id)).map((c) => c.id);
}

export default function MatchPanel({ experience, onKeyword }: { experience: Experience; onKeyword: () => void }) {
  const { id, matches } = experience;
  const setMatchRole = useAppStore((s) => s.setMatchRole);
  const updateMatchScene = useAppStore((s) => s.updateMatchScene);
  const confirmMatches = useAppStore((s) => s.confirmMatches);

  const key = `${id}:match`;
  const status = useAutoTask(key, !!experience.star && matches === null, () => draftMatches(id));
  const secondaryCount = matches?.filter((m) => m.role === "secondary").length ?? 0;
  const primary = matches?.find((m) => m.role === "primary");
  const emptyScenes = COMPETENCIES.filter((c) => matches?.some((m) => m.competencyId === c.id && !m.scene.trim()));
  const canConfirm = !!primary && emptyScenes.length === 0;
  // 다음 버튼이 꺼진 이유. 완성 전·후 화면이 같은 문장을 쓴다 (완성한 경험에서도 말없이 꺼지지 않게)
  const blockReason = !matches
    ? null
    : !primary
      ? "대표 역량을 하나 골라 주세요."
      : emptyScenes.length
        ? `장면을 적어 주세요: ${emptyScenes.map((c) => c.name).join(", ")}`
        : null;

  // 카드 순서는 화면에 들어올 때·새 제안을 받았을 때만 정한다 (누를 때마다 카드가 위아래로 움직이지 않게, 2026-12-15 사용자 결정)
  const [sorted, setSorted] = useState<{ id: string; ids: string[]; looseAt: number } | null>(null);
  if (matches && sorted?.id !== id) setSorted({ id, ids: sortCompetencies(matches), looseAt: matches.length });
  const order = sorted?.id === id ? sorted.ids : COMPETENCIES.map((c) => c.id);
  // 순서를 정할 때 연결 안 한 무리가 시작한 자리: 두 무리 사이를 조금 더 띄운다
  const firstLooseAt = sorted?.id === id ? sorted.looseAt : -1;

  // [다시 제안받기]를 기다리는 동안 버튼이 꺼져 키보드 위치를 잃으므로, 끝나면 그 버튼으로 돌려놓는다
  const redoRef = useRef<HTMLButtonElement>(null);
  const redo = async () => {
    const ok = await confirmAction({ title: "역량 연결을 새로 제안받을까요?", body: "지금 고친 내용은 사라져요.", confirmLabel: "다시 제안받기" });
    if (!ok) return;
    await runTask(key, () => draftMatches(id));
    setSorted(null);
    const now = document.activeElement;
    if (!now || now === document.body) redoRef.current?.focus();
  };

  // 세 칸(Segmented Control) = 라디오 묶음: Tab은 고른 칸 하나만 지나고, 안에서는 화살표·Home/End로 고른다 (홈 구슬과 같은 방식)
  const onRoleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'));
    const i = radios.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const n = radios.length;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % n
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + n) % n
      : e.key === "Home" ? 0
      : e.key === "End" ? n - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    radios[next].focus();
    radios[next].click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold sm:text-xl">역량 연결</h2>
          {/* 늘 같은 설명: AI가 근거를 들어 먼저 연결하고, 사용자는 확인·수정한다 (2026-12-11 사용자 결정, 2026-12-15 짧게).
              몇 개 골랐는지·보조가 찼는지는 카드 위 연결 현황 한 줄이 맡는다 */}
          <p className="mt-1 text-sm text-ink-soft">AI가 원고의 행동을 근거로 연결했어요. 맞는지 확인하고 필요하면 고쳐 주세요.</p>
        </div>
        {matches && (
          // 테두리 없는 글자 버튼, STAR 원고의 [전체 다시 생성]과 같은 자리·모양 (누르는 영역은 그대로)
          <Button ref={redoRef} variant="ghost" size="sm" loading={status?.state === "loading"} onClick={() => void redo()}>
            {status?.state !== "loading" && <RefreshCw className="size-4" aria-hidden />}
            다시 제안받기
          </Button>
        )}
      </div>

      <TaskState status={status} loadingText="이 경험에 맞는 역량을 고르고 있어요" />

      {matches && (
        <>
          <div>
            {/* 연결 현황: 규칙(대표 1·보조 최대 2)을 숫자로 늘 보여 주고, 보조가 차면 바꾸는 법을 뒤에 붙인다.
                상자가 나타났다 사라지지 않아 아래 카드가 밀리지 않는다 */}
            <p className="pt-2 text-sm text-ink-faint">
              대표 <b className="font-semibold text-ink-soft tabular-nums">{primary ? 1 : 0}/1</b>
              {" · "}보조 <b className="font-semibold text-ink-soft tabular-nums">{secondaryCount}/{MAX_SECONDARY_COMPETENCIES}</b>
              {secondaryCount >= MAX_SECONDARY_COMPETENCIES && (
                <span id="secondary-full">
                  {" · "}보조를 바꾸려면 하나를 &lsquo;연결 안 함&rsquo;으로
                </span>
              )}
            </p>
            <ul className="mt-2 space-y-2">
              {order.map((cid, i) => {
                const c = COMPETENCIES.find((x) => x.id === cid)!;
                const m = matches.find((x) => x.competencyId === c.id);
                const role = m?.role ?? null;
                return (
                  // 연결한 역량 = 장면까지 있는 카드, 연결 안 한 역량 = 이름과 토글만 있는 낮은 줄 (2026-12-15 사용자 결정)
                  <li
                    key={c.id}
                    className={`rounded-xl border transition-colors duration-150 ${m ? "border-line-strong bg-surface p-4" : "border-line bg-subtle px-4 py-3 sm:py-2"} ${i === firstLooseAt && i > 0 ? "!mt-4" : ""}`}
                  >
                    {/* 이름은 토글과 가운데 줄 맞춤 (설명을 뺀 뒤 이름이 위에 붙어 비어 보여서, 2026-12-15 사용자 결정) */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        {/* 역량 설명은 늘 보이지 않고 이름에 마우스를 올리면 (7번 반복돼서). 화면 읽기 프로그램에는 그대로 읽힌다 */}
                        <p className={`font-semibold ${m ? "" : "text-ink-soft"}`} title={c.description}>
                          {c.name}
                          <span className="sr-only">: {c.description}</span>
                        </p>
                      </div>
                      {/* 몽타주 Segmented Control: 세 칸 같은 너비, 선택 칸 = 흰 손잡이. 둥글기 바깥 12px·안쪽 8px(= 바깥 − 여백 4px, 사용자 결정).
                          마우스 기기 640px 이상은 칸 32px·폭 248px로 작게, 터치 기기는 40px 그대로 (2026-12-15 사용자 결정) */}
                      <div role="radiogroup" aria-label={`${c.name} 연결`} onKeyDown={onRoleKey} className="grid shrink-0 grid-cols-3 rounded-lg bg-ink/[0.06] p-1 sm:w-[17rem] sm:pointer-fine:w-[15.5rem]">
                        {ROLE_OPTIONS.map((o) => {
                          const active = role === o.value;
                          const blocked = o.value === "secondary" && role !== "secondary" && secondaryCount >= MAX_SECONDARY_COMPETENCIES;
                          return (
                            <button
                              key={o.label}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              tabIndex={active ? 0 : -1}
                              disabled={blocked}
                              title={blocked ? `보조 역량은 최대 ${MAX_SECONDARY_COMPETENCIES}개예요` : undefined}
                              aria-describedby={blocked ? "secondary-full" : undefined}
                              onClick={() => setMatchRole(id, c.id, o.value)}
                              className={`min-h-10 cursor-pointer whitespace-nowrap sm:pointer-fine:min-h-8 rounded-[8px] px-2 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:text-disabled ${
                                active ? "bg-surface text-ink shadow-[0_1px_3px_rgb(23_23_23/0.12)]" : "text-ink-faint hover:text-ink"
                              }`}
                            >
                              {o.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {m && (
                      <div className="relative mt-3">
                        {/* 라벨 "근거"는 칸 안 왼쪽에 (2026-12-15 사용자 결정): 위 설명의 "근거로 연결했어요. 맞는지 확인"과 같은 말이고, 라벨 줄이 없어져 카드가 낮아진다.
                            칸은 공통 입력 칸 그대로. 라벨은 문장과 같은 글자 크기·줄 높이·위치(테두리 1 + 안쪽 여백 12px)라 첫 줄 글자 아랫선이 맞는다.
                            줄이 바뀌면 둘째 줄은 문장 시작점에 맞춰진다 */}
                        <label htmlFor={`scene-${c.id}`} className="pointer-events-none absolute top-[13px] left-[13px] text-base leading-[1.625] font-semibold text-ink-faint">
                          근거
                        </label>
                        <AutoTextarea
                          className="pl-14"
                          id={`scene-${c.id}`}
                          value={m.scene}
                          onChange={(e) => updateMatchScene(id, c.id, e.target.value)}
                          placeholder="장면 한 줄 (예: 지도형 홈 제안에 근거로 설득)"
                          minRows={1}
                          aria-invalid={!m.scene.trim() || undefined}
                          aria-describedby={!m.scene.trim() ? `scene-${c.id}-empty` : undefined}
                        />
                        {/* 빈 칸 바로 아래에 안내 (맨 아래 안내만으로는 어느 칸이 비었는지 찾기 어려워서) */}
                        {!m.scene.trim() && (
                          <p id={`scene-${c.id}-empty`} className="mt-1 text-sm text-danger-text">
                            장면을 적어야 다음으로 넘어갈 수 있어요.
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {experience.status === "matching" ? (
            // 좁은 화면에서는 안내를 버튼 위로 올려 둘 다 한 줄로 읽히게 (옆에 두면 둘 다 두 줄로 꺾임)
            <div className="flex flex-col items-end gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
              {blockReason && <p id="match-block-reason" className="text-right text-sm text-ink-soft">{blockReason}</p>}
              <Button className="shrink-0 whitespace-nowrap" disabled={!canConfirm} aria-describedby={blockReason ? "match-block-reason" : undefined} onClick={() => confirmMatches(id)}>
                다음: 역량 키워드
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          ) : (
            // 키워드 단계 이후: 안내 상자 없이 버튼만, 원고의 [다음] 버튼과 같은 자리. 넘어갈 수 없을 때만 이유를 옆에 (2026-12-15 사용자 결정)
            // 여기서 바꾸면 키워드도 맞춰진다 (새로 연결한 역량의 키워드는 키워드 단계에서 만듦)
            <div className="flex flex-col items-end gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
              {blockReason && <p id="match-block-reason" className="text-right text-sm text-ink-soft">{blockReason}</p>}
              <Button variant="secondary" className="shrink-0 whitespace-nowrap" disabled={!canConfirm} aria-describedby={blockReason ? "match-block-reason" : undefined} onClick={() => { confirmMatches(id); onKeyword(); }}>
                역량 키워드로
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
