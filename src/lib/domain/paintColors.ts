// 홈 역량 물감의 색 규칙 (CLAUDE.md 8절 "역량 물감").
// 색에는 뜻이 없다: 역량을 구분하는 것은 물감 모양이고, 색은 사용자가 마음대로 바꾼다.
// 바꾼 색은 경험 데이터와 따로 브라우저에만 저장한다 (PAINT_COLORS_KEY).
import { COMPETENCIES } from "./competencies";
import type { CompetencyId } from "./types";

export type PaintColors = Record<CompetencyId, string>;

export const PAINT_COLORS_KEY = "dots:paint-colors";

/** 처음 색: 뜻 없이 보기 좋은 조합 (무지개 순서가 아니게 섞음) */
export const DEFAULT_PAINT_COLORS: PaintColors = {
  problem_solving: "#41a1ce",
  challenge: "#ea6c2b",
  decision: "#3f7831",
  trial_error: "#f54168",
  collaboration: "#12279a",
  conflict: "#fecb30",
  motivation: "#cb1317",
};

/** 팔레트 16색 (이름은 화면 읽기 프로그램용) */
export const PAINT_SWATCHES: { hex: string; name: string }[] = [
  { hex: "#cb1317", name: "빨강" },
  { hex: "#ea6c2b", name: "주황" },
  { hex: "#fecb30", name: "노랑" },
  { hex: "#3f7831", name: "초록" },
  { hex: "#22a39a", name: "청록" },
  { hex: "#41a1ce", name: "하늘" },
  { hex: "#12279a", name: "남색" },
  { hex: "#663e62", name: "보라" },
  { hex: "#f54168", name: "분홍" },
  { hex: "#b9b2f0", name: "연보라" },
  { hex: "#f3d9b8", name: "살구" },
  { hex: "#8a5a3b", name: "갈색" },
  { hex: "#f6f6f4", name: "흰색" },
  { hex: "#9a9a9a", name: "회색" },
  { hex: "#4a4a4a", name: "진회색" },
  { hex: "#1b1b1b", name: "검정" },
];

/** "#RGB"·"RRGGBB"처럼 적은 값을 "#rrggbb"로. 색이 아니면 null */
export function normalizeHex(input: string): string | null {
  const s = input.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`;
  if (/^[0-9a-f]{3}$/.test(s)) return `#${[...s].map((c) => c + c).join("")}`;
  return null;
}

/** 저장된 글자를 색 묶음으로. 깨졌거나 색이 아닌 값은 그 역량만 처음 색으로 */
export function parsePaintColors(raw: string | null): PaintColors {
  const out = { ...DEFAULT_PAINT_COLORS };
  if (!raw) return out;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return out;
    for (const c of COMPETENCIES) {
      const v = (data as Record<string, unknown>)[c.id];
      const hex = typeof v === "string" ? normalizeHex(v) : null;
      if (hex) out[c.id] = hex;
    }
  } catch {
    // 깨진 값이면 처음 색
  }
  return out;
}

/** 저장할 글자: 처음 색과 다른 역량만 남긴다 (처음 색을 나중에 바꿔도 안 고친 사람은 새 색을 보게) */
export function serializePaintColors(colors: PaintColors): string {
  const changed = Object.fromEntries(COMPETENCIES.filter((c) => colors[c.id] !== DEFAULT_PAINT_COLORS[c.id]).map((c) => [c.id, colors[c.id]]));
  return JSON.stringify(changed);
}

export interface Hsv {
  /** 색상 0~360 */
  h: number;
  /** 채도 0~1 */
  s: number;
  /** 밝기 0~1 */
  v: number;
}

export function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (k: number) => {
    const x = (k + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(x, 4 - x, 1));
  };
  return `#${[f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
}
