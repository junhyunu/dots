import { Outfit } from "next/font/google";

// 영어 글꼴(한글 없음). 홈 타이틀(굵기 400)과 서비스 이름 로고(굵기 600)에만 쓴다 (CLAUDE.md 8절, 2026-12-16 사용자 결정)
// 빌드할 때 받아 사이트에서 직접 내보낸다. 홈·작업 화면 모두에서 쓰므로 한 곳에서 불러온다
export const outfit = Outfit({ subsets: ["latin"], weight: ["400", "600"], display: "swap" });
