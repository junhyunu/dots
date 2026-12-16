"use client";
// 역량 물감 7개. 태블릿 이상은 한 줄, 모바일은 캐러셀(가운데 온 물감이 선택됨).
// 키보드: 하나의 라디오 그룹 — Tab으로 들어와 ←→(↑↓)로 이동하며 선택, Home/End.
// 색 바꾸기: 물감 오른쪽 위 팔레트 버튼 → 팔레트 창. 마우스 기기는 올리거나 키보드로 오면, 터치 기기는 고른 물감에만 보인다.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Palette } from "lucide-react";
import { COMPETENCIES } from "@/lib/domain/competencies";
import { DEFAULT_PAINT_COLORS, PAINT_COLORS_KEY, parsePaintColors, serializePaintColors, type PaintColors } from "@/lib/domain/paintColors";
import type { CompetencyId } from "@/lib/domain/types";
import PaintBlob from "./PaintBlob";
import PalettePopover from "./PalettePopover";

interface Props {
  selected: CompetencyId;
  counts: Record<CompetencyId, number>;
  onSelect: (id: CompetencyId) => void;
}

const IDS = COMPETENCIES.map((c) => c.id);
const SCROLL_TIMELINE = typeof CSS !== "undefined" && CSS.supports("animation-timeline: view()");

function useArrowKeys(selected: CompetencyId, onSelect: (id: CompetencyId) => void, focus: (id: CompetencyId) => void) {
  return (e: KeyboardEvent) => {
    const i = IDS.indexOf(selected);
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? IDS[(i + 1) % IDS.length]
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? IDS[(i - 1 + IDS.length) % IDS.length]
      : e.key === "Home" ? IDS[0]
      : e.key === "End" ? IDS[IDS.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    onSelect(next);
    focus(next);
  };
}

/** 바꾼 물감 색: 경험 데이터와 따로 이 브라우저에 기억한다 (홈은 브라우저에서만 그려서 처음부터 읽어도 된다) */
function usePaintColors() {
  const [colors, setColors] = useState<PaintColors>(() => {
    try {
      return parsePaintColors(localStorage.getItem(PAINT_COLORS_KEY));
    } catch {
      return { ...DEFAULT_PAINT_COLORS };
    }
  });
  const setColor = useCallback((id: CompetencyId, hex: string) => {
    setColors((prev) => {
      if (prev[id] === hex) return prev;
      const next = { ...prev, [id]: hex };
      try {
        localStorage.setItem(PAINT_COLORS_KEY, serializePaintColors(next));
      } catch {
        // 저장할 수 없는 브라우저면 이번 화면에서만 바뀐다
      }
      return next;
    });
  }, []);
  return [colors, setColor] as const;
}

type Where = "row" | "slide";

// 선택 표시는 물감 색과 섞이지 않게 따로 보여 준다(색은 사용자가 바꾸는 것이라 뜻이 없다):
// 물감 아래 잉크색 막대 + (한 줄 배치에서) 선택 안 된 물감은 조금 작게
function PaintButton({ id, name, count, color, selected, onSelect, compact, dim, refFn, paletteOpen, onPalette, paletteRef }: {
  id: CompetencyId; name: string; count: number; color: string; selected: boolean; onSelect: (id: CompetencyId) => void; compact?: boolean;
  /** 선택 안 된 물감을 조금 작게 (모바일 캐러셀은 자체 크기 변화가 있어 쓰지 않음) */
  dim?: boolean;
  refFn: (el: HTMLButtonElement | null) => void;
  paletteOpen: boolean;
  onPalette: (cell: HTMLElement) => void;
  paletteRef: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <div className="group relative">
      <button
        ref={refFn}
        type="button"
        role="radio"
        aria-checked={selected}
        aria-label={`${name}, ${count ? `경험 ${count}개` : "경험 없음"}`}
        tabIndex={selected ? 0 : -1}
        onClick={() => onSelect(id)}
        className="paint-button block w-full cursor-pointer rounded-xl focus-visible:outline-offset-4"
      >
        <span className={`block transition-transform duration-300 ease-out ${dim && !selected ? "scale-90 motion-reduce:scale-100" : ""}`}>
          <PaintBlob competencyId={id} name={name} count={count} color={color} compact={compact} />
        </span>
      </button>
      {/* 팔레트 버튼: 경험이 있는 물감만. 라디오 버튼 안에 넣을 수 없어 옆에 겹쳐 둔다.
          Tab 순서에는 고른 물감의 것만(라디오 묶음 바로 다음), 나머지는 마우스로 */}
      {count > 0 && (
        <button
          ref={paletteRef}
          type="button"
          data-palette-button
          aria-label={`${name} 물감 색 바꾸기`}
          aria-haspopup="dialog"
          aria-expanded={paletteOpen}
          tabIndex={selected ? 0 : -1}
          onClick={(e) => onPalette(e.currentTarget.parentElement!)}
          className={`absolute top-0 right-[4%] flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-ink shadow-[0_4px_12px_-4px_rgb(0_0_0/0.25)] transition-opacity duration-150 md:pointer-fine:size-9 pointer-fine:group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 pointer-coarse:opacity-100 ${
            paletteOpen ? "opacity-100" : "opacity-0"
          } ${selected ? "" : "pointer-coarse:hidden"}`}
        >
          <Palette className="size-[18px]" aria-hidden />
        </button>
      )}
      <span
        aria-hidden
        className={`mx-auto mt-3 block h-1 w-8 rounded-full bg-ink transition-[transform,opacity] duration-200 ease-out ${
          selected ? "opacity-100" : "scale-x-0 opacity-0"
        }`}
      />
    </div>
  );
}

export default function PaintGroup({ selected, counts, onSelect }: Props) {
  const rowRefs = useRef<Partial<Record<CompetencyId, HTMLButtonElement | null>>>({});
  const slideRefs = useRef<Partial<Record<CompetencyId, HTMLButtonElement | null>>>({});
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [colors, setColor] = usePaintColors();

  // ----- 팔레트 창: 한 번에 하나, 누른 물감 칸 바로 아래에 (화면 밖으로 나가지 않게 좌우를 맞춤) -----
  const [palette, setPalette] = useState<{ id: CompetencyId; where: Where; style: CSSProperties } | null>(null);
  const paletteRefs = useRef<Partial<Record<`${Where}:${CompetencyId}`, HTMLButtonElement | null>>>({});
  const togglePalette = (id: CompetencyId, where: Where, cell: HTMLElement) => {
    const wrap = wrapRef.current;
    if (!wrap || (palette?.id === id && palette.where === where)) return setPalette(null);
    const w = wrap.getBoundingClientRect();
    const c = cell.getBoundingClientRect();
    const width = Math.min(320, w.width);
    const left = Math.min(w.width - width, Math.max(0, c.left + c.width / 2 - w.left - width / 2));
    setPalette({ id, where, style: { top: c.bottom - w.top + 8, left, width } });
  };
  const closePalette = (refocus: boolean) => {
    if (refocus && palette) paletteRefs.current[`${palette.where}:${palette.id}`]?.focus({ preventScroll: true });
    setPalette(null);
  };
  // 다른 물감을 고르거나(넘기기 포함) 창 크기가 바뀌면 자리가 어긋나므로 닫는다
  useEffect(() => setPalette(null), [selected]);
  useEffect(() => {
    const close = () => setPalette(null);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  const onRowKey = useArrowKeys(selected, onSelect, (id) => rowRefs.current[id]?.focus());
  const onSlideKey = useArrowKeys(selected, onSelect, (id) => slideRefs.current[id]?.focus({ preventScroll: true }));

  // ----- 모바일 캐러셀 -----
  const fromScroll = useRef(false);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  /** 각 슬라이드의 가운데와의 거리(0~1)를 --d로 넘겨 크기·투명도를 바꾼다 (transform·opacity만) */
  const paint = useCallback(() => {
    const track = trackRef.current;
    if (!track || SCROLL_TIMELINE) return; // CSS가 처리함
    const center = track.scrollLeft + track.clientWidth / 2;
    for (const el of track.children as HTMLCollectionOf<HTMLElement>) {
      const mid = el.offsetLeft + el.offsetWidth / 2;
      const d = Math.min(1, Math.abs(mid - center) / el.offsetWidth);
      el.style.setProperty("--d", d.toFixed(3));
    }
  }, []);

  const nearest = useCallback((): CompetencyId | null => {
    const track = trackRef.current;
    if (!track) return null;
    const center = track.scrollLeft + track.clientWidth / 2;
    let best: CompetencyId | null = null;
    let bestDist = Infinity;
    [...(track.children as HTMLCollectionOf<HTMLElement>)].forEach((el, i) => {
      const dist = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
      if (dist < bestDist) [bestDist, best] = [dist, IDS[i]];
    });
    return best;
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    let settle: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
      clearTimeout(settle);
      // 스크롤이 멈추면 가운데 물감을 선택
      settle = setTimeout(() => {
        const id = nearest();
        if (id && id !== selectedRef.current) {
          fromScroll.current = true;
          onSelect(id);
        }
      }, 120);
    };
    paint();
    track.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", paint);
    return () => {
      track.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", paint);
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [paint, nearest, onSelect]);

  // 탭·키보드로 선택이 바뀌면 그 물감을 가운데로
  useEffect(() => {
    if (fromScroll.current) {
      fromScroll.current = false;
      return;
    }
    const track = trackRef.current;
    const el = slideRefs.current[selected];
    if (!track || !el || track.offsetParent === null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 버튼을 감싼 상자가 아니라 슬라이드 칸 자체를 기준으로 가운데에 맞춘다
    const slide = el.closest<HTMLElement>(".paint-slide");
    if (!slide) return;
    track.scrollTo({ left: slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
  }, [selected]);

  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = (dir: 1 | -1) => {
    const i = IDS.indexOf(selected);
    const next = IDS[Math.min(IDS.length - 1, Math.max(0, i + dir))];
    if (next !== selected) onSelect(next);
    // 끝까지 가면 누른 버튼이 꺼져 키보드 위치를 잃으므로 반대쪽 버튼으로 옮긴다
    if (next === IDS[IDS.length - 1]) prevRef.current?.focus({ preventScroll: true });
    else if (next === IDS[0]) nextRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={wrapRef} className="relative">
      {/* 태블릿 이상: 한 줄 */}
      <div role="radiogroup" aria-label="역량 선택" onKeyDown={onRowKey} className="hidden grid-cols-7 gap-3 md:grid lg:gap-6">
        {COMPETENCIES.map((c) => (
          <PaintButton
            key={c.id}
            id={c.id}
            name={c.name}
            count={counts[c.id]}
            color={colors[c.id]}
            selected={selected === c.id}
            onSelect={onSelect}
            dim
            refFn={(el) => void (rowRefs.current[c.id] = el)}
            paletteOpen={palette?.id === c.id && palette.where === "row"}
            onPalette={(cell) => togglePalette(c.id, "row", cell)}
            paletteRef={(el) => void (paletteRefs.current[`row:${c.id}`] = el)}
          />
        ))}
      </div>

      {/* 모바일: 캐러셀 */}
      <div className="relative md:hidden">
        <div
          ref={trackRef}
          role="radiogroup"
          aria-label="역량 선택 (옆으로 넘겨 보세요)"
          onKeyDown={onSlideKey}
          className="paint-track -mx-4 flex overflow-x-auto py-4 [padding-inline:calc(50%-21vw)]"
        >
          {COMPETENCIES.map((c) => (
            <div key={c.id} className="paint-slide w-[42vw] shrink-0 px-[3vw]">
              <PaintButton
                id={c.id}
                name={c.name}
                count={counts[c.id]}
                color={colors[c.id]}
                selected={selected === c.id}
                onSelect={onSelect}
                compact
                refFn={(el) => void (slideRefs.current[c.id] = el)}
                paletteOpen={palette?.id === c.id && palette.where === "slide"}
                onPalette={(cell) => togglePalette(c.id, "slide", cell)}
                paletteRef={(el) => void (paletteRefs.current[`slide:${c.id}`] = el)}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex items-center justify-center gap-3">
          <button
            ref={prevRef}
            type="button"
            onClick={() => step(-1)}
            disabled={selected === IDS[0]}
            aria-label="이전 역량"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-line text-ink-soft disabled:opacity-30"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <span className="text-sm tabular-nums text-ink-faint" aria-hidden>
            {IDS.indexOf(selected) + 1} / {IDS.length}
          </span>
          <button
            ref={nextRef}
            type="button"
            onClick={() => step(1)}
            disabled={selected === IDS[IDS.length - 1]}
            aria-label="다음 역량"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-line text-ink-soft disabled:opacity-30"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      </div>
      {palette && (
        <PalettePopover
          key={`${palette.where}:${palette.id}`}
          name={COMPETENCIES.find((c) => c.id === palette.id)!.name}
          color={colors[palette.id]}
          defaultColor={DEFAULT_PAINT_COLORS[palette.id]}
          onChange={(hex) => setColor(palette.id, hex)}
          onClose={closePalette}
          style={palette.style}
        />
      )}
    </div>
  );
}
