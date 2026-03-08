# AppLayout.tsx Fixes Needed

## Inline styles with hardcoded colors (must use CSS variables for light/dark support):

1. Line 149: SubNav - `borderBottom: '1px solid #2a1f47', background: 'rgba(11,9,20,0.95)'` — DARK ONLY, breaks light mode
2. Line 172: SubNav active indicator - `background: '#a78bfa'` — should use CSS var
3. Line 191: MobileTabBar - `background: 'rgba(11,9,20,0.96)', borderTop: '1px solid #2a1f47'` — DARK ONLY
4. Line 284: Loading spinner - `from-violet-500 to-cyan-600` — cyan should be removed
5. Line 299: Redirect spinner - `from-violet-500 to-cyan-600` — cyan should be removed
6. Line 321: Header - `background: 'rgba(11,9,20,0.92)', borderBottom: '1px solid #2a1f47'` — DARK ONLY
7. Line 329: Logo gradient - `background: 'linear-gradient(135deg, #a78bfa, #06d6a0)'` — OK for brand mark
8. Line 414: Avatar gradient - `from-violet-400 to-cyan-500` — cyan should be removed
9. Line 440: XP bar track - `background: '#2a1f47'` — DARK ONLY
10. Line 442: XP bar fill - `background: 'linear-gradient(90deg, #a78bfa, #06d6a0)'` — OK for gamification

## Key issue: ALL hardcoded dark backgrounds break light mode
- Must use `bg-background/95` or `bg-card/95` with backdrop-blur instead
- Must use `border-border` instead of `#2a1f47`
