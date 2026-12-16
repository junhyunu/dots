"use client";
// 메인 홈: 상단 바 → 타이틀 → 역량 물감 7개 → 선택한 역량의 경험 결과물 카드 → 역량 탭
import { useCallback, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Outfit } from "next/font/google";
import { ArrowRight, Sparkles } from "lucide-react";
import { EXAMPLES } from "@/content/examples";
import { COMPETENCIES } from "@/lib/domain/competencies";
import { itemsFor, toShowcase, type ShowcaseExperience } from "@/lib/domain/showcase";
import type { CompetencyId } from "@/lib/domain/types";
import { useAppStore } from "@/lib/store/useAppStore";
import { DotsWordmark } from "@/components/brand/DotsLogo";
import ThemeToggle from "@/components/brand/ThemeToggle";
import FeedbackButton from "@/components/feedback/FeedbackButton";
import PaintGroup from "./paint/PaintGroup";

// 홈 타이틀 전용 영어 글꼴(한글 없음). 물감이 강해서 글자는 가늘고 고르게: 굵기 400 하나만 (2026-12-16 사용자 결정)
const outfit = Outfit({ subsets: ["latin"], weight: "400", display: "swap" });
import ExperienceDeck from "./cards/ExperienceDeck";
import CompetencyTabs from "./cards/CompetencyTabs";
import EmptyCompetency from "./cards/EmptyCompetency";
import { href } from "@/lib/mode";

function useShowcase() {
  const order = useAppStore((s) => s.experienceOrder);
  const experiences = useAppStore((s) => s.experiences);
  return useMemo(() => {
    const done = order.map((id) => experiences[id]).flatMap((e) => (e ? [toShowcase(e)].filter((x): x is ShowcaseExperience => !!x) : []));
    // 물감 숫자는 내 경험만 센다 (예시는 반영하지 않음)
    const counts = Object.fromEntries(
      COMPETENCIES.map((c) => [c.id, done.filter((d) => d.matches.some((m) => m.competencyId === c.id)).length]),
    ) as Record<CompetencyId, number>;
    return { done, counts, showExamples: done.length === 0 };
  }, [order, experiences]);
}

export default function HomePage() {
  const { done, counts, showExamples } = useShowcase();
  const [selected, setSelected] = useState<CompetencyId>(() => COMPETENCIES.find((c) => counts[c.id] > 0)?.id ?? COMPETENCIES[0].id);
  // 물감 선택은 바로 반영하고, 큰 카드 영역은 낮은 우선순위로 다시 그려 넘기기·호버가 끊기지 않게 한다
  const [cardCompetency, setCardCompetency] = useState(selected);
  const [, startTransition] = useTransition();
  const select = useCallback((id: CompetencyId) => {
    setSelected(id);
    startTransition(() => setCardCompetency(id));
  }, []);
  const cardItems = itemsFor(showExamples ? EXAMPLES : done, cardCompetency);

  return (
    <div className="min-h-dvh">
      {/* 상단 바: 로고 + 서비스명 / 의견 남기기 · 테마 전환. 아이콘은 PC 24px(로고 글자와 맞춤)·휴대폰 20px (2026-11-04 사용자 결정) */}
      <header className="sticky top-(--top-offset) z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href={href("/")} aria-label="Dots 닷츠 홈" className="flex min-h-11 items-center rounded-lg">
            <DotsWordmark large />
          </Link>
          <div className="flex items-center gap-0.5">
            <FeedbackButton iconClass="size-5 sm:size-6" />
            <ThemeToggle iconClass="size-5 sm:size-6" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* 중앙 상단: 영어 타이틀(Outfit) + 한글 한 줄 */}
        <section aria-labelledby="hero-title" className="flex flex-col items-center pb-12 pt-16 text-center sm:pb-16 sm:pt-24">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm text-ink-soft">
            <Sparkles className="size-3.5" aria-hidden />
            자기소개서·면접 경험 정리
          </p>
          <h1
            id="hero-title"
            lang="en"
            className={`${outfit.className} mt-6 text-[length:clamp(32px,11.2vw,42px)] font-normal leading-[1.08] tracking-[-0.03em] sm:text-[72px]`}
          >
            Connect the dots.
            <br />
            Tell your story.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft text-balance break-keep sm:text-xl">
            경험을 하나씩 정리하면 역량에 색이 채워져요.
          </p>
          {/* 물감 한 줄 모양 버튼: 모양(mask) 위에 버튼 파랑을 칠하고 빛·그늘(shade)을 겹친다. 상태는 globals.css의 .paint-cta */}
          <Link
            href={href("/work?new=1")}
            className="paint-cta mt-8 inline-flex h-[65px] w-[210px] items-center justify-center gap-1.5 rounded-[20px] text-base font-bold text-on-primary"
          >
            <span aria-hidden className="paint-cta-art absolute inset-0 block">
              <span className="paint-cta-fill absolute inset-0 block bg-primary-fill" />
              <img src="/paint/cta-shade.webp" alt="" draggable={false} className="absolute inset-0 size-full select-none" />
            </span>
            <span className="relative inline-flex items-center gap-1.5 [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]">
              경험 정리하기
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </Link>
        </section>

        {/* 역량 물감 7개 */}
        <section aria-label="역량" className="pb-10 md:pt-4 md:pb-14">
          <h2 className="sr-only">역량</h2>
          <PaintGroup selected={selected} counts={counts} onSelect={select} />
        </section>

        {/* 경험 결과물 카드 */}
        <section aria-label="선택한 역량의 경험 결과물" className="pb-16">
          <h2 className="sr-only">선택한 역량의 경험 결과물</h2>
          {showExamples && (
            <p className="mb-4 text-center text-sm text-ink-faint break-keep">
              첫 경험을 완성하기 전까지 예시를 보여 드려요.
            </p>
          )}
          {cardItems.length > 0 ? (
            <ExperienceDeck key={cardCompetency} items={cardItems} competencyId={cardCompetency} />
          ) : (
            <EmptyCompetency competencyId={cardCompetency} />
          )}
          <CompetencyTabs selected={selected} counts={counts} onSelect={select} />
        </section>
      </main>
    </div>
  );
}
