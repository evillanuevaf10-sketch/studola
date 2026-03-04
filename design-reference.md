# Design Reference: ecompayouts.com → MedPass

## Key Design Observations

### Color Palette
- **Background**: Pure white (#FFFFFF) — clean, clinical, light
- **Primary accent**: Bright blue (approx #3B82F6 / blue-500 range) — used for CTA buttons, highlights
- **Secondary gradient**: Blue-to-purple gradient on hero background blob (soft, airy)
- **Text**: Near-black (#111827) for headings, medium gray (#6B7280) for body
- **Cards**: White with very subtle gray border (#E5E7EB), soft shadow
- **Badge/pill**: Light gray background with dark text

### For MedPass — Medical Blue Adaptation
- Background: White or very light gray (#F8FAFC)
- Primary: Medical blue — #2563EB (blue-600) or #0EA5E9 (sky-500, lighter/cleaner)
- Accent gradient: sky-400 → blue-500 (lighter, more clinical feel)
- Text: #0F172A (slate-900) headings, #64748B (slate-500) body
- Cards: White, border #E2E8F0, shadow-sm

### Typography
- Headings: Very bold, large, tight tracking — Inter or similar sans-serif
- Body: Regular weight, relaxed line-height, gray
- Nav: Medium weight, clean

### Layout Patterns
- Centered hero with large bold headline
- Floating 3D icon cards around the hero
- Feature cards: white bg, left-aligned title + description + illustration
- "Why Choose Us" section: large heading on left, feature list on right
- Clean white nav with logo left, links center, CTA button right (rounded pill)
- Sections separated by generous whitespace, not borders

### Component Styles
- Buttons: Rounded pill shape, solid blue fill, white text, slight shadow
- Cards: White bg, rounded-xl, subtle border, no heavy shadows
- Badges/labels: Small pill, gray bg, uppercase tracking
- Nav: Sticky, white/frosted, clean
