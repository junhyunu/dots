"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Menu, Plus, Search, X } from "lucide-react";
import { useActiveExperience, useAppStore, type View } from "@/lib/store/useAppStore";
import { DotsWordmark } from "./brand/DotsLogo";
import ThemeToggle from "./brand/ThemeToggle";
import FeedbackButton from "./feedback/FeedbackButton";
import NewExperienceForm from "./experience/NewExperienceForm";
import ExperienceItemMenu, { type ExperienceItemMenuHandle } from "./experience/ExperienceItemMenu";
import { confirmAction } from "./ui/ConfirmDialog";
import ExperienceWorkspace, { type Step } from "./experience/ExperienceWorkspace";
import CompetencyMatrix from "./matching/CompetencyMatrix";
import { href } from "@/lib/mode";
import { highlightRange, matchExperience, snippetAround, type SearchHit } from "@/lib/domain/search";
import type { Experience } from "@/lib/domain/types";

const STATUS_LABEL = { interviewing: "질문 중", drafting: "원고", keyword: "키워드", matching: "역량 연결", done: "완료" };
const STEPS: Step[] = ["interview", "star", "match", "keyword", "story"];
/** 경험이 이만큼 이상일 때만 검색칸을 보여 준다 */
const SEARCH_MIN = 5;


// 경험 줄 왼쪽 표시: 서류 아이콘 대신 작은 점(경험 하나 = 점 하나, 2026-12-16 사용자 결정).
// 평소 옅은 회색(disabled 토큰, 글자만큼 진하면 점이 먼저 보여서), 지금 보고 있는 줄은 그 줄 글자색(파랑)을 따른다. 파란 점은 "다음 할 일" 표시라 평소엔 쓰지 않는다.
// 16px 칸은 그대로 두어 경험명 시작 위치가 바뀌지 않게 하고, 경험명 첫 줄 높이(1lh)의 가운데에 놓는다
function ExperienceDot({ active = false }: { active?: boolean }) {
  return (
    <span aria-hidden className="flex h-[1lh] w-4 shrink-0 items-center justify-center text-[15px] leading-snug">
      <span className={`size-1.5 rounded-full ${active ? "bg-current" : "bg-disabled"}`} />
    </span>
  );
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const r = highlightRange(text, query);
  if (!r) return <>{text}</>;
  return (
    <>
      {text.slice(0, r[0])}
      <mark className="rounded-sm bg-primary-soft font-semibold text-primary-text">{text.slice(r[0], r[1])}</mark>
      {text.slice(r[1])}
    </>
  );
}

function ExperienceItem({ exp, hit, query, active, onClick }: { exp: Experience; hit: SearchHit; query: string; active: boolean; onClick: () => void }) {
  const working = exp.status !== "done";
  const updateBasic = useAppStore((s) => s.updateBasic);
  const deleteExperience = useAppStore((s) => s.deleteExperience);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(exp.basic.title);

  const startRename = () => {
    setDraft(exp.basic.title);
    setRenaming(true);
  };
  // ⋯ 목록으로 한 일(이름 바꾸기·삭제 취소)이 끝나면 키보드 위치를 방금 쓴 ⋯로 돌려놓는다.
  // ⋯가 숨어 있으면(휴대폰에서 꾹 눌러 연 줄) 그 경험 줄로 (2026-11-15, 페이지 맨 앞으로 사라지던 문제)
  const rowRef = useRef<HTMLButtonElement>(null);
  const backToMenu = () => {
    if (!menuRef.current?.focus()) rowRef.current?.focus();
  };
  const refocusAfterRename = useRef(false);
  useEffect(() => {
    if (renaming || !refocusAfterRename.current) return;
    refocusAfterRename.current = false;
    backToMenu();
  }, [renaming]);

  // 빈 이름은 저장하지 않는다 (원래 이름으로). Enter·Esc로 끝내면 ⋯로 돌아오고, 바깥을 눌러 끝내면 누른 곳에 둔다
  const finishRename = (save: boolean, refocus = false) => {
    const title = draft.trim();
    if (save && title && title !== exp.basic.title) updateBasic(exp.id, { ...exp.basic, title });
    refocusAfterRename.current = refocus;
    setRenaming(false);
  };
  // 휴대폰: 줄을 꾹 누르면(0.5초) ⋯ 목록이 열린다. 손가락이 움직이면(스크롤) 취소, 열린 뒤 손을 떼도 경험은 열리지 않음 (2026-11-10)
  const menuRef = useRef<ExperienceItemMenuHandle>(null);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => cancelPress, []);
  const onPointerDown = (e: React.PointerEvent) => {
    longPressed.current = false;
    if (e.pointerType !== "touch") return;
    cancelPress();
    press.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        press.current = null;
        longPressed.current = true;
        navigator.vibrate?.(10);
        menuRef.current?.open();
      }, 500),
    };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) cancelPress();
  };

  const remove = async () => {
    const ok = await confirmAction({
      title: "이 경험을 삭제할까요?",
      body: `'${exp.basic.title}' 경험이 사라지고 되돌릴 수 없어요.`,
      confirmLabel: "삭제",
      tone: "danger",
    });
    if (ok) deleteExperience(exp.id);
    else backToMenu();
  };

  if (renaming)
    return (
      // 이름 칸: 손가락 기기 44px, 마우스 기기 36px
      <li className="flex min-h-11 items-center gap-2 rounded-lg bg-subtle px-3 pointer-fine:py-1.5">
        <ExperienceDot />
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => finishRename(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") finishRename(true, true);
            if (e.key === "Escape") {
              // 서랍 메뉴 닫기로 넘어가지 않게
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              finishRename(false, true);
            }
          }}
          aria-label="경험명 바꾸기"
          className="min-h-11 min-w-0 flex-1 rounded-lg border pointer-fine:min-h-9 border-primary bg-surface px-2 text-[15px] focus:ring-2 focus:ring-primary/20 focus:outline-none"
        />
      </li>
    );

  return (
    // 마우스를 올리거나 키보드로 오면 오른쪽 위 단계 표시 자리에 ⋯가 나온다. 휴대폰(마우스 없음)은 지금 보고 있는 경험에만 늘 보인다
    <li className="group relative">
      <button
        ref={rowRef}
        type="button"
        onClick={() => {
          if (longPressed.current) {
            longPressed.current = false;
            return;
          }
          onClick();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
        // 꾹 누를 때 브라우저의 글자 선택·길게 누르기 메뉴가 뜨지 않게
        onContextMenu={(e) => {
          if (press.current || longPressed.current) e.preventDefault();
        }}
        aria-current={active ? "page" : undefined}
        // 키보드 테두리는 줄 안쪽에 (목록 스크롤 상자에 양옆이 잘리지 않게)
        className={`flex min-h-11 w-full cursor-pointer items-start gap-2 rounded-lg py-2 pr-1 pl-3 text-left transition-colors duration-150 select-none [-webkit-touch-callout:none] focus-visible:-outline-offset-2 ${
          active ? "bg-primary-soft text-primary-text" : "hover:bg-subtle"
        }`}
      >
        <ExperienceDot active={active} />
        <span className="min-w-0 flex-1">
          {/* 비슷한 이름도 구분되게 두 줄까지 */}
          <span className="line-clamp-2 text-[15px] leading-snug break-keep">
            <Highlighted text={exp.basic.title} query={query} />
          </span>
          {hit.field && (
            // 옅은 파랑(지금 보는 줄)·회색(마우스 올림) 바탕 위에서도 읽히게 ink-soft (2026-11-15)
            <span className="mt-0.5 block truncate text-xs text-ink-soft">
              {hit.field} · <Highlighted text={snippetAround(hit.text, query)} query={query} />
            </span>
          )}
        </span>
        {/* 완료는 표시하지 않고, 작업 중일 때만 어느 단계인지 보여 준다. ⋯가 나오면 그 자리를 비켜 준다.
            ⋯ 자리는 마우스가 있는 기기와 지금 보고 있는 줄에만 남긴다 (휴대폰에서 다른 줄 이름이 일찍 줄바꿈되지 않게) */}
        <span
          className={`mt-0.5 flex shrink-0 justify-end ${active ? "min-w-9" : "[@media(hover:hover)]:min-w-9"} group-hover:invisible group-has-[:focus-visible]:invisible ${active ? "[@media(hover:none)]:invisible" : ""}`}
        >
          {working && <span className="rounded-md bg-subtle px-1.5 py-0.5 text-xs font-medium text-ink-soft">{STATUS_LABEL[exp.status]}</span>}
        </span>
      </button>
      <ExperienceItemMenu
        ref={menuRef}
        title={exp.basic.title}
        onRename={startRename}
        onDelete={() => void remove()}
        // 휴대폰에서 지금 보고 있지 않은 줄의 ⋯는 보이지 않을 뿐 아니라 눌리지도 않게(exp-menu-idle) → 줄 어디를 눌러도 그 경험이 열림
        className={`absolute top-0 right-0 opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 focus-visible:-outline-offset-2 ${active ? "[@media(hover:none)]:opacity-100" : "exp-menu-idle"}`}
      />
    </li>
  );
}

/** 홈에서 넘어온 주소(?new=1, ?id=...&step=...)를 읽어 화면을 맞춘다.
 *  링크로 넘어올 때는 화면이 먼저 그려진 뒤 주소가 바뀌므로 window.location 대신 useSearchParams를 쓴다. */
function useUrlIntent(): Step | undefined {
  const params = useSearchParams();
  const router = useRouter();
  const setView = useAppStore((s) => s.setView);
  const readStep = (q: URLSearchParams) => {
    const s = q.get("step") as Step | null;
    return s && STEPS.includes(s) ? s : undefined;
  };
  const [step, setStep] = useState<Step | undefined>(() => readStep(params));
  // 주소가 바뀔 때마다 읽는다: 이미 작업 화면에 있을 때 [새 경험 시연] 같은 링크로 ?new=1이 붙어도 반영되게
  const query = params.toString();
  useEffect(() => {
    if (!query) return;
    const q = new URLSearchParams(query);
    setStep(readStep(q));
    if (q.get("new")) setView("new");
    else {
      const id = q.get("id");
      if (id && useAppStore.getState().experiences[id]) setView("experience", id);
    }
    // 읽은 주소는 정리한다 (새로고침 시 다시 적용되지 않게)
    router.replace(href("/work"), { scroll: false });
  }, [query, setView, router]);
  return step;
}

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const order = useAppStore((s) => s.experienceOrder);
  const experiences = useAppStore((s) => s.experiences);
  const view = useAppStore((s) => s.view);
  const activeId = useAppStore((s) => s.activeExperienceId);
  const setView = useAppStore((s) => s.setView);

  const go = (v: View, id?: string) => {
    setView(v, id);
    onNavigate();
  };

  // 검색어는 저장하지 않는다 (새로고침하면 비워짐)
  const [query, setQuery] = useState("");
  const all = order.map((id) => experiences[id]).filter((e): e is Experience => !!e);
  const hits = all.flatMap((exp) => {
    const hit = matchExperience(exp, query);
    return hit ? [{ exp, hit }] : [];
  });
  const working = all.filter((e) => e.status !== "done").length;

  return (
    <nav aria-label="경험 목록" className="flex h-full flex-col gap-6 p-4">
      <button
        type="button"
        onClick={() => go("new")}
        // 새 경험 화면에 있을 때 = 잉크색 글자 테두리 버튼(현재 페이지), 다른 화면 = 파란 글자 테두리 버튼 (사용자 결정)
        aria-current={view === "new" ? "page" : undefined}
        className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 font-medium transition-colors duration-150 ${
          view === "new" ? "border-line-strong bg-surface font-semibold text-ink" : "border-line-strong bg-surface font-semibold text-primary-text hover:bg-subtle"
        }`}
      >
        <Plus className="size-4" aria-hidden />새 경험 정리하기
      </button>

      <div className="flex min-h-0 flex-1 flex-col">
        <p className="mb-2 flex items-center justify-between px-1 text-xs font-semibold text-ink-faint">
          경험
          {all.length > 0 && <span className="tabular-nums">{all.length}</span>}
        </p>
        {all.length >= SEARCH_MIN && (
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Esc: 검색어부터 지운다 (비어 있으면 서랍 닫기로 넘어감)
                if (e.key === "Escape" && query) {
                  e.stopPropagation();
                  setQuery("");
                }
              }}
              aria-label="경험 검색"
              aria-describedby="exp-search-hint"
              placeholder="경험 검색"
              className="block min-h-11 w-full rounded-lg border border-line-strong bg-surface pr-10 pl-9 text-[15px] placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none sm:pointer-fine:min-h-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="검색어 지우기"
                // 손가락 기기는 44px(검색칸 높이 그대로), 마우스 기기 640px 이상은 40px
                className="absolute top-1/2 right-0 flex size-11 -translate-y-1/2 cursor-pointer sm:pointer-fine:right-0.5 sm:pointer-fine:size-10 items-center justify-center rounded-lg text-ink-faint hover:text-ink"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>
        )}
        <p id="exp-search-hint" className="sr-only">경험명, 시기, 역할, 연결 역량, 역량 키워드에서 찾아요</p>
        <p aria-live="polite" className="sr-only">
          {query ? `${hits.length}개 찾음` : ""}
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {all.length === 0 ? (
            <p className="px-1 text-sm text-ink-faint">아직 정리한 경험이 없어요.</p>
          ) : hits.length === 0 ? (
            <p className="px-1 py-2 text-sm break-keep text-ink-faint">&lsquo;{query.trim()}&rsquo;와 맞는 경험이 없어요.</p>
          ) : (
            <>
              {/* 작업 중인 경험을 위에 모은다 */}
              {[
                { label: "작업 중", list: hits.filter((h) => h.exp.status !== "done") },
                { label: "완료", list: hits.filter((h) => h.exp.status === "done") },
              ].map(
                (g) =>
                  g.list.length > 0 && (
                    <section key={g.label} aria-label={g.label} className="mb-3">
                      {working > 0 && <p className="mb-1 px-1 text-xs text-ink-faint">{g.label}</p>}
                      <ul className="space-y-0.5">
                        {g.list.map(({ exp, hit }) => (
                          <ExperienceItem
                            key={exp.id}
                            exp={exp}
                            hit={hit}
                            query={query}
                            active={view === "experience" && activeId === exp.id}
                            onClick={() => go("experience", exp.id)}
                          />
                        ))}
                      </ul>
                    </section>
                  ),
              )}
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => go("matrix")}
        aria-current={view === "matrix" ? "page" : undefined}
        className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 transition-colors duration-150 ${
          view === "matrix" ? "bg-primary-soft text-primary-text" : "hover:bg-subtle"
        }`}
      >
        <LayoutGrid className="size-4" aria-hidden />
        내 역량 한눈에 보기
      </button>
    </nav>
  );
}

export default function AppShell() {
  const initialStep = useUrlIntent();
  const view = useAppStore((s) => s.view);
  const experience = useActiveExperience();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  // 메뉴 아이콘의 파란 점: 지금 보고 있는 경험 말고 작업 중인 경험이 더 있을 때만 (사용자 결정 A)
  const viewingId = view === "experience" ? experience?.id : undefined;
  const waiting = useAppStore((s) => Object.values(s.experiences).filter((e) => e.status !== "done" && e.id !== viewingId).length);

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // 서랍이 열려 있는 동안: Esc = 닫기, 뒤 화면은 스크롤되지 않음, PC 폭이 되면 닫기
  useEffect(() => {
    if (!drawerOpen) return;
    // 확인 창(삭제 등) 안의 Esc는 그 창만 닫는다. 서랍까지 닫히지 않게 (2026-11-15)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as Element | null)?.closest?.("dialog")) setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setDrawerOpen(false);
    wide.addEventListener("change", onWide);
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prevOverflow;
      wide.removeEventListener("change", onWide);
    };
  }, [drawerOpen]);

  // 열면 키보드 위치를 서랍 안([메뉴 닫기])으로, 닫으면 메뉴 버튼으로 돌려놓는다.
  // 경험을 골라 닫힌 경우처럼 다른 곳이 이미 초점을 가져갔으면 건드리지 않는다
  useEffect(() => {
    if (drawerOpen) {
      wasOpen.current = true;
      closeBtnRef.current?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      const a = document.activeElement;
      if (!a || a === document.body) menuBtnRef.current?.focus({ preventScroll: true });
    }
  }, [drawerOpen]);

  // 서랍 안에서만 Tab이 돈다 (⋯ 목록은 body에 떠 있어 따로 처리됨)
  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !drawerRef.current) return;
    const items = [
      ...drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    ].filter((el) => el.getClientRects().length > 0);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // 다른 화면(다른 경험·내 역량 한눈에 보기·새 경험)으로 바뀌면 맨 위(경험 제목·단계 탭)부터 보이게.
  // 이전 화면의 스크롤 위치에 머물면 어떤 경험이 열렸는지 안 보여서 (2026-11-08). 처음 열 때는 그대로
  const screenKey = view === "experience" ? `experience:${experience?.id}` : view;
  const lastScreen = useRef(screenKey);
  useEffect(() => {
    if (lastScreen.current === screenKey) return;
    lastScreen.current = screenKey;
    window.scrollTo({ top: 0 });
  }, [screenKey]);

  // 선택된 경험이 지워졌으면 새 경험 화면으로
  const content =
    view === "matrix" ? <CompetencyMatrix /> : view === "experience" && experience ? <ExperienceWorkspace key={experience.id} experience={experience} initialStep={initialStep} /> : <NewExperienceForm />;

  return (
    <div className="flex min-h-dvh">
      {/* 키보드 사용자용: 평소엔 숨어 있고 Tab으로 오면 왼쪽 위에 뜬다. 주소에 #이 남지 않게 코드로 옮긴다 */}
      <div className="fixed top-[calc(var(--top-offset)+0.5rem)] left-2 z-30" inert={drawerOpen}>
        <a
          href="#main-content"
          onClick={(e) => {
            e.preventDefault();
            mainRef.current?.focus({ preventScroll: true });
            mainRef.current?.scrollIntoView({ block: "start" });
          }}
          className="sr-only rounded-lg border border-line-strong bg-surface text-sm font-semibold text-primary-text shadow-md focus:not-sr-only focus:flex focus:min-h-11 focus:items-center focus:px-4"
        >
          본문으로 건너뛰기
        </a>
      </div>

      {/* 데스크톱 사이드바 */}
      <aside className="sticky top-(--top-offset) hidden h-[calc(100dvh-var(--top-offset))] w-64 shrink-0 flex-col border-r border-line bg-bg lg:flex">
        <div className="flex items-center justify-between pl-5 pr-3 pt-3">
          <Link href={href("/")} aria-label="Dots 닷츠 홈으로" className="flex min-h-11 items-center rounded-lg">
            <DotsWordmark />
          </Link>
          <div className="flex items-center gap-0.5">
            <FeedbackButton />
            <ThemeToggle />
          </div>
        </div>
        <div className="min-h-0 flex-1">
          <Sidebar onNavigate={() => {}} />
        </div>
      </aside>

      {/* 모바일 상단 바 + 서랍 */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 서랍이 열려 있는 동안 가려진 상단 바·본문은 누르거나 Tab으로 갈 수 없게(inert) */}
        <header inert={drawerOpen} className="sticky top-(--top-offset) z-20 flex h-14 items-center gap-2 border-b border-line bg-bg/95 px-2 backdrop-blur lg:hidden">
          <button
            ref={menuBtnRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={waiting ? `메뉴 열기, 작업 중인 경험 ${waiting}개` : "메뉴 열기"}
            className="relative flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-subtle"
          >
            <Menu className="size-6" aria-hidden />
            {waiting > 0 && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-bg" />}
          </button>
          <Link href={href("/")} aria-label="Dots 닷츠 홈으로" className="flex min-h-11 flex-1 items-center rounded-lg">
            <DotsWordmark />
          </Link>
          <div className="flex items-center gap-0.5">
            <FeedbackButton iconClass="size-6" />
            <ThemeToggle large />
          </div>
        </header>

        {drawerOpen && (
          <div ref={drawerRef} onKeyDown={trapTab} className="fixed inset-0 z-50 overscroll-contain lg:hidden" role="dialog" aria-modal="true" aria-label="메뉴">
            <div className="absolute inset-0 touch-none bg-scrim dark:bg-scrim-dark" onClick={() => setDrawerOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overscroll-contain bg-bg shadow-xl">
              <div className="flex h-14 items-center justify-between px-4">
                <Link href={href("/")} aria-label="Dots 닷츠 홈으로" className="flex min-h-11 items-center rounded-lg">
                  <DotsWordmark />
                </Link>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="메뉴 닫기"
                  className="flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-subtle"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>
              <div className="h-[calc(100dvh-56px)]">
                <Sidebar onNavigate={() => setDrawerOpen(false)} />
              </div>
            </div>
          </div>
        )}

        <main
          inert={drawerOpen}
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-3xl flex-1 scroll-mt-[calc(var(--top-offset)+3.5rem)] px-4 py-6 focus:outline-none sm:px-6 lg:scroll-mt-(--top-offset) lg:py-10"
        >
          {content}
        </main>
      </div>
    </div>
  );
}
