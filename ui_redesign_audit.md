# Medola UI/UX Redesign Audit Data

## Typography Issues
- 920 uses of text-sm, 901 uses of text-xs — app is dominated by tiny text
- Only 12 uses of text-4xl, 6 of text-5xl, 4 of text-6xl — headlines are too small
- 581 font-semibold vs 461 font-bold — no clear hierarchy, everything looks the same weight
- Only 13 uses of tracking-tight — headlines lack the premium tight tracking
- 75 uses of font-display — good, but needs to be more prominent
- 88 uses of text-[10px] and 13 uses of text-[9px] — too many micro-text instances

## Spacing Issues
- 484 uses of p-2 (8px) and 380 uses of p-3 (12px) — most cards have tiny padding
- Only 93 uses of p-6 and 46 uses of p-8 — very few sections have generous padding
- 436 uses of gap-2 and 300 uses of gap-3 — gaps are too tight everywhere
- Cards feel cramped because padding is too small

## Card Design Issues
- 672 rounded-xl and 75 rounded-2xl — inconsistent border radius
- 71 shadow-sm, 35 shadow-md — shadows are too subtle, no depth
- No glassmorphism or backdrop-blur on cards
- No gradient borders or glow effects

## Hover States
- 93 hover:text-foreground — generic, no personality
- 69 hover:bg-violet-700 — good for buttons
- 26 hover:shadow-md — some lift effect but not enough
- No hover:scale or hover:-translate-y for lift effects

## Animation Issues
- 0 Framer Motion usage — no page transitions, no entrance animations
- 227 transition-colors, 210 transition-all — basic CSS transitions only
- No scroll-triggered animations
- No micro-interactions (confetti, level-up, streak celebrations)

## Page Complexity Ranking (top 15 by lines)
1. Dashboard.tsx — 1747 lines, 79 cards, 11 inline, 60 hovers
2. AIStudyHubPage.tsx — 1575 lines, 8 cards, 7 inline, 23 hovers
3. CustomDecksPage.tsx — 1483 lines, 38 cards, 3 inline, 32 hovers
4. ProfilePage.tsx — 1462 lines, 75 cards, 4 inline, 33 hovers
5. ComponentShowcase.tsx — 1437 lines (reference page, skip)
6. StudyGroupsPage.tsx — 1432 lines, 83 cards, 2 inline, 36 hovers
7. AdminPage.tsx — 1158 lines, 40 cards, 0 inline, 15 hovers
8. LearnModePage.tsx — 947 lines, 29 cards, 9 inline, 7 hovers
9. BattlesPage.tsx — 863 lines, 15 cards, 2 inline, 19 hovers
10. FlashcardsPage.tsx — 785 lines, 11 cards, 3 inline, 17 hovers
11. StudyPlanPage.tsx — 751 lines, 13 cards, 1 inline, 8 hovers
12. CustomPracticeTestPage.tsx — 671 lines, 2 cards, 0 inline, 14 hovers
13. LiveArenaPage.tsx — 649 lines, 4 cards, 0 inline, 7 hovers
14. PracticeExamTakePage.tsx — 635 lines, 0 cards, 1 inline, 7 hovers
15. QuizPage.tsx — 577 lines, 13 cards, 2 inline, 11 hovers

## Total scope
- 56 page files
- ~29,000 lines of page code
- ~700 card-like containers to update
- ~450 hover states to enhance
- ~70 inline styles remaining
- 0 Framer Motion animations (all need to be added)
