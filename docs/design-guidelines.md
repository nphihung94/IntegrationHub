# IntegrationHub — Design Guidelines

> Dark-mode developer dashboard. Data-dense, professional, technical.
> Inspired by Linear, Raycast, and Vercel dashboards.

---

## 1. Color Palette

### Background Layers
| Token | Hex | Usage |
|---|---|---|
| `bg-base` | `#0C0E14` | App background, deepest layer |
| `bg-surface` | `#141720` | Cards, panels, sidebar |
| `bg-elevated` | `#1C2030` | Dropdowns, modals, hover states |
| `bg-overlay` | `#242840` | Tooltips, popovers |
| `bg-border` | `#252A3A` | Dividers, card borders |
| `bg-subtle` | `#1A1E2E` | Table row alternates, input bg |

### Accent — Violet/Indigo (developer-grade, not generic blue)
| Token | Hex | Usage |
|---|---|---|
| `accent-50` | `#F0EEFF` | Tint backgrounds |
| `accent-100` | `#DDD9FF` | Light badges |
| `accent-300` | `#A99BFF` | Subtle highlights |
| `accent-400` | `#8B7BF5` | Hover states |
| `accent-500` | `#7C6EE8` | **Primary accent** — buttons, links, active states |
| `accent-600` | `#6B5DD4` | Button hover |
| `accent-700` | `#5547BE` | Pressed states |

### Status Colors
| Token | Hex | Usage |
|---|---|---|
| `status-success` | `#22C55E` | Active integrations, 2xx responses |
| `status-success-bg` | `#0D2818` | Success badge background |
| `status-error` | `#EF4444` | Errors, failed executions |
| `status-error-bg` | `#2A0F0F` | Error badge background |
| `status-warning` | `#F59E0B` | Warnings, retries, degraded |
| `status-warning-bg` | `#261A06` | Warning badge background |
| `status-pending` | `#94A3B8` | Pending, queued, unknown |
| `status-pending-bg` | `#1A2030` | Pending badge background |
| `status-info` | `#38BDF8` | Info badges, method GET |
| `status-info-bg` | `#06192A` | Info badge background |

### Text
| Token | Hex | Usage |
|---|---|---|
| `text-primary` | `#E8EAF0` | Headings, primary labels |
| `text-secondary` | `#A1A8BC` | Subtext, descriptions |
| `text-muted` | `#636B84` | Timestamps, helper text |
| `text-disabled` | `#3D4356` | Disabled states |
| `text-accent` | `#8B7BF5` | Links, active items |
| `text-code` | `#C4CFE8` | Code, mono values |
| `text-masked` | `#636B84` | Masked credential values |

### Method Badge Colors
| Method | Bg | Text |
|---|---|---|
| GET | `#06192A` | `#38BDF8` |
| POST | `#0D2818` | `#22C55E` |
| PUT | `#261A06` | `#F59E0B` |
| PATCH | `#1A0F26` | `#A99BFF` |
| DELETE | `#2A0F0F` | `#EF4444` |

---

## 2. Typography

### Font Stack
```css
--font-heading: 'Plus Jakarta Sans', system-ui, sans-serif;
--font-body:    'Plus Jakarta Sans', system-ui, sans-serif;
--font-mono:    'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
```

**Rationale:** Plus Jakarta Sans has geometric confidence without Inter's ubiquity. Its slightly condensed uppercase reads well at small sizes in data tables. JetBrains Mono for logs/credentials has clear character distinction (0/O, 1/l/I) — critical for developer trust.

### Type Scale
| Token | Size | Line Height | Weight | Usage |
|---|---|---|---|---|
| `text-xs` | 11px | 16px | 400/500 | Timestamps, helper |
| `text-sm` | 13px | 20px | 400 | Table cells, labels |
| `text-base` | 14px | 22px | 400 | Body, descriptions |
| `text-lg` | 16px | 24px | 500/600 | Card titles |
| `text-xl` | 18px | 28px | 600 | Section headings |
| `text-2xl` | 22px | 32px | 700 | Page titles |
| `text-3xl` | 28px | 36px | 700 | Stat numbers |
| `text-mono-sm` | 11px | 18px | 400 | Log rows, inline code |
| `text-mono-base` | 13px | 20px | 400 | Code blocks, log detail |

### Letter Spacing
- Headings: `-0.01em` to `-0.02em` (slight tightening for technical feel)
- Labels/caps: `0.06em` (uppercase tracking for section labels)
- Mono: `0` (default)

---

## 3. Spacing System

Base unit: **4px**

| Token | Value | Usage |
|---|---|---|
| `space-1` | 4px | Micro gaps, icon padding |
| `space-2` | 8px | Tight component internal padding |
| `space-3` | 12px | Badge padding, compact items |
| `space-4` | 16px | Card padding (compact), list items |
| `space-5` | 20px | Standard component padding |
| `space-6` | 24px | Card padding (standard) |
| `space-8` | 32px | Section spacing |
| `space-10` | 40px | Page section gap |
| `space-12` | 48px | Large section separation |

### Layout Grid
- Sidebar width: `220px` (collapsed: `56px`)
- Content max-width: `1280px`
- Content padding: `24px 32px`
- Card gap: `16px`
- Table row height: `44px`

---

## 4. Border Radius
| Token | Value | Usage |
|---|---|---|
| `radius-sm` | 4px | Badges, tags, small chips |
| `radius-base` | 6px | Buttons, inputs, small cards |
| `radius-md` | 8px | Cards, panels |
| `radius-lg` | 12px | Modals, large cards |
| `radius-xl` | 16px | Drawers, onboarding panels |
| `radius-full` | 9999px | Avatars, pill badges |

---

## 5. Shadows & Elevation
```css
--shadow-sm:  0 1px 3px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04);
--shadow-md:  0 4px 12px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05);
--shadow-lg:  0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.06);
--shadow-accent: 0 0 0 3px rgba(124,110,232,0.25); /* focus ring */
--glow-accent: 0 0 20px rgba(124,110,232,0.15);
```

---

## 6. Component Specifications

### Status Badge
```
[● Active]   bg: #0D2818  text: #22C55E  dot: #22C55E
[● Paused]   bg: #1A2030  text: #94A3B8  dot: #94A3B8
[● Error]    bg: #2A0F0F  text: #EF4444  dot: #EF4444 (pulse animation)
[● Draft]    bg: #1A1E2E  text: #636B84  dot: #636B84
[● Archived] bg: #1A1E2E  text: #3D4356  dot: #3D4356
[● Degraded] bg: #261A06  text: #F59E0B  dot: #F59E0B (pulse animation)
```
- Padding: `4px 8px`
- Border-radius: `4px`
- Font: 11px/500, uppercase, letter-spacing: 0.06em
- Dot size: 6px circle, inline before text

### Integration Card
- Layout: horizontal, 72px tall (in list view)
- Left: 32x32 type logo/icon, colored by integration type
- Middle: name (text-lg/600), type label (text-xs/muted) + last run timestamp
- Right: status badge + error count (if >0, red badge) + chevron
- Background: bg-surface, border: 1px solid bg-border
- Hover: bg-elevated, border-color shifts to accent-700/30

### Credential Card
- Layout: vertical card, 120px
- Header: type icon + credential name + status dot
- Body: masked value display `••••••••••••` in mono font
- Footer: last used + rotate button (icon only)
- Encryption badge: lock icon + "AES-256" label in muted text
- Hover reveals partial "Copy" and "Rotate" action buttons

### Log Row (Table)
- Columns: status dot | method badge | integration name | endpoint URL (truncated) | duration | timestamp | chevron
- Row height: 44px
- Status dot: 8px circle, colored
- Method badge: 48px wide, monospace text, colored by method
- Duration: mono font, right-aligned
- Timestamp: muted, xs size, right-aligned
- Hover: bg-elevated, shows action icons

### Sidebar Nav Item
- Height: 36px
- Padding: `0 12px`
- Icon: 16px, `text-muted` default / `text-accent` active
- Label: text-sm/500, `text-secondary` default / `text-primary` active
- Active state: bg-elevated, left border 2px accent-500, text-primary
- Hover: bg-overlay/40

### Input / Select
- Background: bg-subtle
- Border: 1px solid bg-border
- Focus: border-color accent-500, box-shadow: shadow-accent
- Text: text-primary, placeholder: text-muted
- Height: 36px, padding: `0 12px`
- Radius: radius-base

### Button Variants
- **Primary:** bg-accent-500, text-white, hover: bg-accent-600
- **Secondary:** bg-bg-elevated, border: bg-border, hover: bg-overlay
- **Ghost:** transparent, text-secondary, hover: bg-elevated
- **Danger:** bg-status-error-bg, text-status-error, border: error/30
- Height: 32px (compact), 36px (default)
- Padding: `0 14px` compact / `0 16px` default

### Code / Log Block
- Background: `#080A0F`
- Border: 1px solid bg-border
- Font: JetBrains Mono 12px
- Text: text-code
- Padding: 16px
- Syntax: keywords violet, strings green, numbers cyan, errors red

---

## 7. Animation Tokens
```css
--duration-fast:   100ms;
--duration-base:   150ms;
--duration-slow:   250ms;
--duration-enter:  200ms;
--ease-default:    cubic-bezier(0.16, 1, 0.3, 1);  /* snappy ease-out */
--ease-in:         cubic-bezier(0.4, 0, 1, 1);
--ease-bounce:     cubic-bezier(0.34, 1.56, 0.64, 1);
```

### Micro-interactions
- Status dot pulse (error/degraded): `animation: pulse 2s infinite`
- Live log row entry: `animation: slideInRow 150ms ease-out`
- Drawer open: `transform: translateX(0) 250ms ease-out`
- Skeleton loading: shimmer gradient animation
- Button press: `transform: scale(0.97) 100ms`

---

## 8. Iconography
- Icon set: Lucide React (consistent stroke width: 1.5px)
- Size scale: 12px (inline), 16px (default), 20px (actions), 24px (feature icons)
- Integration type icons: custom colored SVGs (32x32)

---

## 9. Data Density Principles
- **Compact tables:** 44px row height, 13px text — readable without waste
- **Truncation:** Long URLs truncated with `text-overflow: ellipsis`, full on hover tooltip
- **Right-align numbers:** Duration, counts, timestamps right-aligned in tables
- **Batch actions:** Appear as floating bar when rows selected
- **Empty states:** Minimal — icon + single line + one CTA button

---

## 10. Trust & Security Patterns
- All credential values: display as `••••••••` by default
- Reveal on explicit click-hold (not hover) to prevent accidental exposure
- Encryption indicator: `🔒 AES-256` label on every credential card
- Copy action: copies actual value to clipboard (requires re-auth if >15min idle)
- Audit trail: every credential view/copy timestamped in logs
- Status indicators always visible — never hidden behind "more" menus

---

## 11. Responsive Breakpoints
| Breakpoint | Width | Sidebar |
|---|---|---|
| Mobile | < 768px | Hidden (hamburger) |
| Tablet | 768–1024px | Collapsed (icons only, 56px) |
| Desktop | > 1024px | Expanded (220px) |

---

## 12. Accessibility
- Min contrast ratio: 4.5:1 for body text (WCAG AA)
- Focus visible: accent-colored outline, never removed
- All interactive elements: min 44x44px touch target on mobile
- Status conveyed by color AND text/icon (never color-only)
- Reduced motion: all animations respect `prefers-reduced-motion: reduce`
