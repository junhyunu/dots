// 단계 요약("AI가 이해한 내용")이 지금 답과 맞는지 판단하는 규칙 (2026-12-10 사용자 결정)
// 끝난 단계의 답을 고치면 요약은 저절로 바뀌지 않는다. 답이 요약을 만들 때와 달라졌으면
// 요약 상자에서 [요약 다시 만들기]를 권한다. 고쳤다가 처음대로 되돌리면 권하지 않는다.
import type { StageLog } from "./types";

/** 단계의 답 전체를 한 줄 글로 (앞뒤 빈칸 무시, "기억 안 남"은 답과 따로 표시) */
export function answersSignature(log: Pick<StageLog, "rounds">): string {
  return JSON.stringify(log.rounds.map((r) => r.items.map((i) => (i.skipped ? 1 : i.answer.trim()))));
}

/** 요약을 만든 뒤 답이 바뀌었는지. 기준이 없으면(예전 데이터, 아직 고친 적 없음) 바뀌지 않은 것으로 본다 */
export function summaryStale(log: StageLog): boolean {
  return !!log.summary && log.summaryBasis !== undefined && log.summaryBasis !== answersSignature(log);
}
