"use client";
// 경험 결과물 카드 (앞에 나온 카드). 왼쪽: 시기·역할·버튼·대표/보조 역량 / 오른쪽: 고른 역량 카드(키워드·근거 장면) + STAR 칸들.
// 고른 역량과 관련된 것(위 카드, 관련 행동)만 파랗게.
import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, Copy, Download, Loader2, Pencil, PenLine, type LucideIcon } from "lucide-react";
import { competency, competencyName } from "@/lib/domain/competencies";
import { matchFor, summaryKeyword, type ShowcaseExperience } from "@/lib/domain/showcase";
import { copyText, starText } from "@/lib/domain/text";
import { showToast } from "@/components/ui/Toast";
import type { StarFormat } from "@/lib/export/download";
import type { CompetencyId } from "@/lib/domain/types";
import { href } from "@/lib/mode";

/** 역량 이름 + 이/가 (받침 있으면 "이": 문제 해결이, 없으면 "가": 몰입 동기가) */
function withSubject(name: string) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${name}${batchim ? "이" : "가"}`;
}

const workHref =(id: string, step?: string) => href(`/work?id=${encodeURIComponent(id)}${step ? `&step=${step}` : ""}`);

/** 원고 한 칸: 이름은 상자 밖(12px 들여), 내용은 상자 안. 다섯 칸이 같은 모양이라 위에서 아래로 한 흐름으로 읽힌다 (2026-12-16 사용자 결정) */
function Part({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h5 className="mb-2 ps-3 text-sm font-medium text-ink-soft">
        {title}
        {note}
      </h5>
      {children}
    </section>
  );
}

const BOX = "rounded-lg border border-line p-4 text-[15px] leading-relaxed";

/** 긴 글은 5줄까지만 보여 주고 [더 보기]로 펼친다 — 칸이 길어져 아래 "행동"이 화면 밖으로 밀리지 않게 */
function ClampText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflow(el.scrollHeight > el.clientHeight + 1);
    measure();
    const ro = new ResizeObserver(() => !open && measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, open]);
  return (
    <>
      <p ref={ref} className={`text-[15px] ${open ? "" : "line-clamp-5"}`}>{text}</p>
      {(overflow || open) && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="press -mx-2 mt-1 inline-flex min-h-11 cursor-pointer items-center gap-0.5 rounded-lg px-2 text-sm font-medium text-ink-soft sm:pointer-fine:min-h-8"
        >
          {open ? "접기" : "더 보기"}
          {open ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
        </button>
      )}
    </>
  );
}

// primary = 파란 바탕, outline = 흰 바탕 + 파란 글자·테두리, 기본 = 회색 테두리
const FORMATS: { format: StarFormat; label: string }[] = [
  { format: "txt", label: "TXT" },
  { format: "docx", label: "Word" },
  { format: "md", label: "MD" },
];

/** 경험 문서(STAR 원고 + 스토리가 있으면 맨 아래에 모두)를 파일로 내려받기 (브라우저 안에서 만들어 저장) */
function StarDownload({ item }: { item: ShowcaseExperience }) {
  const [busy, setBusy] = useState<StarFormat | null>(null);
  const [failed, setFailed] = useState(false);
  const run = async (format: StarFormat) => {
    setBusy(format);
    setFailed(false);
    try {
      const { downloadStar } = await import("@/lib/export/download");
      await downloadStar(item, format);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-labelledby={`dl-${item.id}`} className="border-t border-line px-5 py-4 sm:px-6">
      <h5 id={`dl-${item.id}`} className="text-sm text-ink-soft">문서로 내려받기</h5>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {FORMATS.map(({ format, label }) => (
          <button
            key={format}
            type="button"
            onClick={() => run(format)}
            disabled={busy !== null}
            aria-label={`${item.basic.title} 문서를 ${label} 파일로 내려받기`}
            className="press inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-sm font-semibold disabled:cursor-wait sm:pointer-fine:min-h-9"
          >
            {busy === format ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
            {label}
          </button>
        ))}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-danger">
          파일을 만들지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </section>
  );
}

function LinkButton({ href, icon: Icon, children, primary = false, outline = false }: { href: string; icon: LucideIcon; children: React.ReactNode; primary?: boolean; outline?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap press rounded-lg px-2.5 text-[15px] font-semibold sm:pointer-fine:min-h-10 ${
        primary ? "bg-primary-fill text-on-primary" : outline ? "border border-primary bg-surface text-primary-text" : "border border-line-strong bg-surface"
      }`}
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

export default function ExperienceCard({ item, competencyId }: { item: ShowcaseExperience; competencyId: CompetencyId }) {
  const [copied, setCopied] = useState(false);
  const match = matchFor(item, competencyId);
  const summary = summaryKeyword(item, competencyId);
  const primary = item.matches.find((m) => m.role === "primary");
  const meta = [item.basic.period, item.basic.role].filter(Boolean).join(" · ");
  const secondaries = item.matches.filter((m) => m.role === "secondary");
  const highlighted = new Set(match?.actionRefs ?? []);
  const onCount = item.star.actions.filter((_, i) => highlighted.has(i)).length;

  const copy = async () => {
    if (await copyText(starText(item.basic.title, item.star))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      showToast("원고를 복사했어요");
    } else showToast("복사하지 못했어요. 원고를 직접 선택해 복사해 주세요.");
  };

  return (
    <div className="card-in grid md:grid-cols-[300px_1fr] lg:grid-cols-[330px_1fr]">
      {/* 왼쪽 프로필 영역 */}
      <aside className="border-b border-line md:border-r md:border-b-0">
        <div className="p-5 sm:p-6">
          {/* 경험명은 바로 위 펼친 줄에 있어 화면에서는 빼고 화면 읽기에만 (2026-12-15 사용자 결정, 글 줄이기) */}
          <h4 className="sr-only">{item.basic.title}</h4>
          {meta && <p className="mb-4 text-sm text-ink-soft break-keep">{meta}</p>}

          <div className="flex flex-wrap gap-1.5">
            {item.example ? (
              <LinkButton href={href("/work?new=1")} icon={PenLine} primary>
                내 경험 정리하기
              </LinkButton>
            ) : (
              <LinkButton href={workHref(item.id, "story")} icon={PenLine} outline>
                {item.hasStory ? "스토리 보기" : "스토리로 완성하기"}
              </LinkButton>
            )}
            <button
              type="button"
              onClick={copy}
              className="press inline-flex min-h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 text-[15px] font-semibold sm:pointer-fine:min-h-10"
            >
              {copied ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? "복사했어요" : "복사"}
            </button>
            {!item.example && (
              <LinkButton href={workHref(item.id, "star")} icon={Pencil}>
                수정
              </LinkButton>
            )}
          </div>
        </div>

        {/* 대표·보조 역량만 (경험명·시기·역할은 위에 있어 뺐고, 두 줄이라 접는 칸 없이, 2026-12-15 사용자 결정) */}
        <dl className="grid grid-cols-[84px_1fr] gap-x-3 gap-y-2.5 border-t border-line px-5 py-4 text-[15px] sm:px-6">
          <dt className="text-ink-faint">대표 역량</dt>
          <dd>{primary ? <span className="rounded-md border border-line-strong bg-surface px-2 py-0.5 text-sm text-primary-text">{competencyName(primary.competencyId)}</span> : "—"}</dd>
          <dt className="text-ink-faint">보조 역량</dt>
          <dd className="flex flex-wrap gap-1.5">
            {secondaries.length
              ? secondaries.map((m) => (
                  <span key={m.competencyId} className="rounded-md bg-subtle px-2 py-0.5 text-sm text-ink-soft">
                    {competencyName(m.competencyId)}
                  </span>
                ))
              : "—"}
          </dd>
        </dl>
        {!item.example && <StarDownload item={item} />}
      </aside>

      {/* 오른쪽: 결과물. 위 = 고른 역량으로 꺼낼 말 하나(예전 Summary·장면 두 칸을 합침), 아래 = STAR 원고 (2026-12-16 사용자 결정) */}
      <div className="p-4 sm:p-6">
        <section className="rounded-lg border border-primary-soft-line bg-primary-soft p-4 sm:p-5">
          <h5 className="flex items-center gap-2 text-sm text-ink-soft">
            {match && (
              // 대표 = 흰 바탕 + 회색 테두리 + 파란 글자, 보조 = 회색 바탕 (파랑 덩어리를 줄임, 2026-11-02 사용자 결정)
              <span
                className={`inline-block rounded-md border px-1.5 py-0.5 text-xs font-semibold ${
                  match.role === "primary" ? "border-line-strong bg-surface text-primary-text" : "border-transparent bg-subtle text-ink-soft"
                }`}
              >
                {match.role === "primary" ? "대표" : "보조"}
              </span>
            )}
            <span className="font-medium">{competency(competencyId).name}</span>
          </h5>
          {summary ? (
            <>
              <p className="mt-3 text-[18px] leading-normal font-semibold text-ink">{summary.keyword}</p>
              <p className="mt-1 leading-relaxed text-ink">{summary.sentence}</p>
            </>
          ) : (
            <p className="mt-3 text-ink-faint">역량 키워드가 아직 없어요.</p>
          )}
          {match?.scene && (
            // "근거"는 역량 연결 화면의 장면 칸 라벨과 같은 말
            <p className="mt-3 flex gap-3 border-t border-primary-soft-line pt-3 text-[15px] leading-relaxed">
              <span className="shrink-0 text-ink-faint">근거</span>
              <span className="min-w-0 text-ink-soft">{match.scene}</span>
            </p>
          )}
        </section>

        {/* STAR 순서대로 한 줄씩: 상황 → 목표 → 행동 → 결과 → 배운 점 */}
        <Part title="상황">
          <div className={BOX}>
            <ClampText text={item.star.situation} />
          </div>
        </Part>
        <Part title="목표">
          <div className={BOX}>
            <ClampText text={item.star.task} />
          </div>
        </Part>
        <Part
          title="행동"
          note={
            onCount > 0 && (
              <span className="font-normal text-ink-faint">
                {" · "}
                {withSubject(competency(competencyId).name)} 드러난 행동 {onCount}개
              </span>
            )
          }
        >
          <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line">
            {item.star.actions.map((a, i) => {
              const on = highlighted.has(i);
              return (
                <li key={i} className={`flex gap-3 p-4 ${on ? "bg-primary-soft" : ""}`}>
                  <span
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      on ? "bg-primary-fill text-on-primary" : "border border-line-strong text-ink-faint"
                    }`}
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {a.label}
                      {on && <span className="sr-only"> ({withSubject(competency(competencyId).name)} 드러난 행동)</span>}
                    </p>
                    <p className="mt-0.5 text-[15px] leading-relaxed text-ink-soft">{a.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Part>
        <Part title="결과">
          <p className={BOX}>{item.star.result}</p>
        </Part>
        <Part title="배운 점">
          <p className={BOX}>{item.star.learning}</p>
        </Part>
      </div>
    </div>
  );
}
