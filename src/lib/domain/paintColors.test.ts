import { describe, expect, it } from "vitest";
import { COMPETENCIES } from "./competencies";
import {
  DEFAULT_PAINT_COLORS,
  PAINT_SWATCHES,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  parsePaintColors,
  serializePaintColors,
} from "./paintColors";

describe("역량 물감 색", () => {
  it("역량 7개마다 처음 색이 있고 서로 다르다", () => {
    const hexes = COMPETENCIES.map((c) => DEFAULT_PAINT_COLORS[c.id]);
    expect(hexes.every((h) => /^#[0-9a-f]{6}$/.test(h))).toBe(true);
    expect(new Set(hexes).size).toBe(7);
  });

  it("팔레트는 16색이고 처음 색 7개가 모두 들어 있다", () => {
    expect(PAINT_SWATCHES).toHaveLength(16);
    expect(new Set(PAINT_SWATCHES.map((s) => s.hex)).size).toBe(16);
    const hexes = PAINT_SWATCHES.map((s) => s.hex);
    for (const c of COMPETENCIES) expect(hexes).toContain(DEFAULT_PAINT_COLORS[c.id]);
  });

  it("직접 적은 색: #을 빼거나 세 글자로 적어도 받고, 색이 아니면 받지 않는다", () => {
    expect(normalizeHex("#1D3C9E")).toBe("#1d3c9e");
    expect(normalizeHex(" 1d3c9e ")).toBe("#1d3c9e");
    expect(normalizeHex("#fa0")).toBe("#ffaa00");
    expect(normalizeHex("#12345")).toBeNull();
    expect(normalizeHex("파랑")).toBeNull();
    expect(normalizeHex("")).toBeNull();
  });

  it("저장된 색이 없거나 깨졌으면 처음 색", () => {
    expect(parsePaintColors(null)).toEqual(DEFAULT_PAINT_COLORS);
    expect(parsePaintColors("{깨진 값")).toEqual(DEFAULT_PAINT_COLORS);
    expect(parsePaintColors("[1,2]")).toEqual(DEFAULT_PAINT_COLORS);
  });

  it("색이 아닌 값·모르는 역량은 버리고 그 역량만 처음 색으로", () => {
    const colors = parsePaintColors(JSON.stringify({ conflict: "#000000", challenge: "red", unknown: "#ffffff", decision: 7 }));
    expect(colors.conflict).toBe("#000000");
    expect(colors.challenge).toBe(DEFAULT_PAINT_COLORS.challenge);
    expect(colors.decision).toBe(DEFAULT_PAINT_COLORS.decision);
    expect(Object.keys(colors)).toHaveLength(7);
  });

  it("바꾼 색만 저장하고, 다시 읽으면 그대로다", () => {
    expect(serializePaintColors(DEFAULT_PAINT_COLORS)).toBe("{}");
    const colors = { ...DEFAULT_PAINT_COLORS, motivation: "#663e62" };
    expect(JSON.parse(serializePaintColors(colors))).toEqual({ motivation: "#663e62" });
    expect(parsePaintColors(serializePaintColors(colors))).toEqual(colors);
  });

  it("색 고르기(색상·채도·밝기)로 바꿨다 돌아와도 같은 색", () => {
    for (const { hex } of PAINT_SWATCHES) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hsvToHex({ h: 240, s: 1, v: 1 })).toBe("#0000ff");
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe("#ff0000");
  });
});
