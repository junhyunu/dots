"use client";
// 물감 색 바꾸기 창: 팔레트 16색 + 직접 고르기(채도·밝기 판, 색상 막대, 색 번호) + [처음 색으로].
// 누르는 즉시 물감 색이 바뀐다(저장 버튼 없음). Esc·바깥 누르기·밖으로 Tab = 닫기.
// 브라우저 기본 색 고르기 창은 쓰지 않는다(기기마다 모양이 달라서, 사용자 결정).
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { PAINT_SWATCHES, hexToHsv, hsvToHex, normalizeHex, type Hsv } from "@/lib/domain/paintColors";

interface Props {
  name: string;
  color: string;
  defaultColor: string;
  onChange: (hex: string) => void;
  /** refocus: 키보드로 닫았을 때(Esc) 팔레트 버튼으로 키보드 위치를 돌려놓을지 */
  onClose: (refocus: boolean) => void;
  style: CSSProperties;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export default function PalettePopover({ name, color, defaultColor, onChange, onClose, style }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  // 회색·검정에서는 색상 값이 사라지므로(색 번호만으로는 되살릴 수 없음) 고르는 동안의 색상·채도·밝기를 따로 들고 있는다
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(color));
  const [hexText, setHexText] = useState(color.toUpperCase());

  /** 팔레트·색 번호·처음 색으로: 색 번호에서 출발 */
  const applyHex = (hex: string) => {
    setHsv(hexToHsv(hex));
    setHexText(hex.toUpperCase());
    onChange(hex);
  };
  /** 판·막대: 색상·채도·밝기에서 출발 */
  const applyHsv = (next: Hsv) => {
    const hex = hsvToHex(next);
    setHsv(next);
    setHexText(hex.toUpperCase());
    onChange(hex);
  };

  // 열리면 지금 색 단추(없으면 첫 단추)로 키보드 위치를 옮긴다
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    (root.querySelector<HTMLElement>('[aria-pressed="true"]') ?? root.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
    root.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  // 바깥을 누르면 닫기 (팔레트 버튼은 스스로 여닫으므로 뺀다)
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onDown = (e: globalThis.PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || rootRef.current?.contains(t) || t.closest("[data-palette-button]")) return;
      closeRef.current(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // ----- 채도·밝기 판 -----
  const svRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const pickAt = (e: PointerEvent) => {
    const r = svRef.current!.getBoundingClientRect();
    applyHsv({ h: hsv.h, s: clamp01((e.clientX - r.left) / r.width), v: clamp01(1 - (e.clientY - r.top) / r.height) });
  };
  const onSvKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const d =
      e.key === "ArrowRight" ? { s: step, v: 0 }
      : e.key === "ArrowLeft" ? { s: -step, v: 0 }
      : e.key === "ArrowUp" ? { s: 0, v: step }
      : e.key === "ArrowDown" ? { s: 0, v: -step }
      : null;
    if (!d) return;
    e.preventDefault();
    applyHsv({ h: hsv.h, s: clamp01(hsv.s + d.s), v: clamp01(hsv.v + d.v) });
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label={`${name} 물감 색 바꾸기`}
      style={style}
      className="absolute z-30 scroll-mb-4 rounded-xl border border-line bg-surface p-4 text-left shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35)]"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onClose(true);
      }}
      onBlur={(e) => {
        // 키보드(Tab)로 창 밖으로 나가면 닫는다. 누르기(relatedTarget 없음)는 위의 바깥 누르기가 맡는다
        const to = e.relatedTarget as Node | null;
        if (to && !e.currentTarget.contains(to)) onClose(false);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold break-keep">{name} 색</h3>
        <p className="shrink-0 text-[13px] text-ink-faint">누르면 바로 바뀌어요</p>
      </div>

      <div role="group" aria-label="팔레트" className="-mx-1 mt-2 grid grid-cols-8">
        {PAINT_SWATCHES.map((s) => (
          <button
            key={s.hex}
            type="button"
            aria-label={s.name}
            aria-pressed={s.hex === color}
            onClick={() => applyHex(s.hex)}
            className="group/sw flex aspect-square cursor-pointer items-center justify-center rounded-full"
          >
            <span
              className="block size-[78%] rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] outline-offset-2 outline-ink group-aria-pressed/sw:outline-2 dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)]"
              style={{ backgroundColor: s.hex }}
            />
          </button>
        ))}
      </div>

      <p className="mt-3 mb-2 text-[13px] font-medium text-ink-soft">직접 고르기</p>
      <div
        ref={svRef}
        role="slider"
        tabIndex={0}
        aria-label="채도와 밝기"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={`채도 ${Math.round(hsv.s * 100)}%, 밝기 ${Math.round(hsv.v * 100)}%`}
        onKeyDown={onSvKey}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          pickAt(e);
        }}
        onPointerMove={(e) => dragging.current && pickAt(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        className="relative h-[120px] cursor-crosshair touch-none rounded-lg"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -m-2 size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.3)]"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: color }}
        />
      </div>
      <input
        type="range"
        min={0}
        max={360}
        step={1}
        value={Math.round(hsv.h)}
        aria-label="색상"
        onChange={(e) => applyHsv({ ...hsv, h: Number(e.target.value) })}
        className="paint-hue mt-3 block w-full"
      />

      <div className="mt-3 flex items-center gap-2">
        <span aria-hidden className="size-10 shrink-0 rounded-lg shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)]" style={{ backgroundColor: color }} />
        <input
          type="text"
          value={hexText}
          aria-label="색 번호 (예: #1D3C9E)"
          spellCheck={false}
          autoCapitalize="characters"
          maxLength={7}
          onChange={(e) => {
            setHexText(e.target.value);
            const hex = normalizeHex(e.target.value);
            // 다 적었을 때만 바꾼다 (세 글자는 여섯 글자를 적는 중일 수 있어 칸을 떠날 때 받는다)
            if (hex && e.target.value.replace("#", "").length === 6) {
              setHsv(hexToHsv(hex));
              onChange(hex);
            }
          }}
          onBlur={() => {
            const hex = normalizeHex(hexText);
            if (hex && hex !== color) applyHex(hex);
            else setHexText(color.toUpperCase());
          }}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-[15px] tabular-nums text-ink"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => applyHex(defaultColor)}
          disabled={color === defaultColor}
          className="-ml-2 min-h-11 cursor-pointer rounded-lg px-2 text-sm font-medium text-ink-soft disabled:cursor-default disabled:text-disabled sm:pointer-fine:min-h-9"
        >
          처음 색으로
        </button>
        <p className="text-xs text-ink-faint">
          <span className="hidden pointer-fine:inline">Esc · </span>바깥을 누르면 닫혀요
        </p>
      </div>
    </div>
  );
}
