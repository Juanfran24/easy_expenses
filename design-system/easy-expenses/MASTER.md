# Design System Master File — Easy Expenses

> **LOGIC:** When building a specific page, first check `design-system/easy-expenses/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file. If not, follow the rules below —
> but read **§0 Precedence** first, because for this project the raw skill output below is not
> the source of truth.

---

## Vigente desde el 22 de diciembre de 2026

Lo aprobado en el repaso de la interfaz. Si algo de abajo lo contradice, manda esta sección y,
por encima de ella, el código de `src/shared/theme/`.

- **Letra:** Figtree en toda la app, en seis tamaños: 12, 14, 16, 20, 28 y 40. El grosor se elige
  con la familia, nunca con `fontWeight`: Android cambiaría la letra por la del sistema.
- **Color:** fondo `#071D16`, tarjeta `#0E3B2E`, elevado `#174D38`, borde `#2E7D5B`, acento
  `#5EBE97`, texto `#D6F7E8`. Ingreso y éxito `#34D399`; gasto, error y peligro `#FB7185`; aviso
  `#F59E0B`. En barras, el gasto usa `#E8405F` (`expenseFill`): junto al verde, el rojo de los
  textos no se distingue bien con daltonismo.
- **Esquinas:** 12 en campos y botones, 16 en tarjetas y 24 en paneles. Los círculos, las píldoras
  y las barras de una gráfica usan su propia medida.
- **Fechas:** solo con `src/utils/dateFormat.ts`: «22 dic. 2026», «22 dic.», «8:07 p. m.», «Dic. 2026».
- **Palabras:** «pago programado», nunca «obligación». Un estado solo se muestra si cambia algo
  («Pendiente», «Anulado»), no cuando todo está normal.

---

**Project:** Easy Expenses (React Native / Expo, dev-client, dark-only today)
**Generated:** 2026-08-15, via `ui-ux-pro-max --design-system` (query: "budget expense tracker dashboard mobile app UI")
**Category (tool-assigned):** Financial Dashboard

---

## 0. Precedence (read this before applying anything below)

Easy Expenses already has an authoritative visual source of truth that predates this skill:

1. **`docs/ANEXO_UI_UX_EASY_EXPENSES_DEV.md`** (v1.0) — audited Figma, fixes the 13 semantic
   tokens, typography scale, spacing, radii and component contracts targeted by session **U-04.1**
   (not yet executed).
2. **`docs/SESIONES_UI_EASY_EXPENSES_DEV.md`** — tracks which of those decisions are already built.
3. **`src/constants/colors.ts`** — the *only* theme layer that exists in code today (dark palette,
   cyan/teal primary `#67E8F9`, green success, red error, four category-complement colors).
4. **Typography**: **Figtree exclusively** since 2026-12-22 (it replaced Sora). See the section above.

`ui-ux-pro-max` is a generic search tool over a database of ~200 web/product design patterns; it
has no awareness of the anexo, the existing token plan, or that this is a native mobile app 2/3
through implementation. Per the skill's own instructions ("retry once on off-topic output, never
persist unverified output, label fallback guidance explicitly"), **the raw output below was
retried once and is still a partial mismatch** — documented here rather than silently discarded,
same convention the project already uses for every other tool/Figma deviation.

### What to keep from this pass
- **Style match "Dark Mode (OLED)"** — corroborates the app's existing dark-only decision (still
  formally open in **U-13.1**) and its risk/accessibility notes (`risk:low`, requires contrast
  4.5:1 / visible focus / reduced motion) are valid, platform-agnostic guidance.
- **Color role taxonomy** (primary/on-primary/accent/background/card/muted/border/destructive) —
  useful as a *naming* reference when U-04.1 maps the anexo's 13 tokens; the literal hex values
  below are **not** applicable, `constants/colors.ts` already fixes the palette.
- **Accessibility/motion checklist items** that are platform-neutral (4.5:1 contrast, visible
  focus, `prefers-reduced-motion` → RN equivalent `AccessibilityInfo.isReduceMotionEnabled`).
- The supplemental domain queries in §4 below (touch targets, icon labeling, chart accessibility)
  — these came back on-topic and RN-specific, unlike the `--design-system` pass.

### What to discard as not applicable to this project
- **Pattern "Enterprise Gateway"** (Hero video / mega menu / "Contact Sales" CTA / client logos) —
  this is a B2B SaaS marketing-landing pattern. Easy Expenses has no landing/marketing surface in
  scope; its actual auth landing copy is already fixed by **U-02.1** (anexo §8.1).
- **Typography "Fira Code / Fira Sans"** — a dashboard/technical mood pairing the tool matched;
  conflicts with the app's single typeface. Do not introduce a second family.
- **All CSS component specs** (`.btn-primary`, `.card`, `.modal-overlay`, `cursor: pointer`,
  `hover`/`transform` transitions) — this is React Native. There is no cursor, no CSS class, no
  `:hover`. The RN equivalents are `Pressable` states (`pressed`/`disabled`) per U-04.2, not CSS.
- **"Responsive: 375/768/1024/1440px" checklist item** — replaced by the anexo's actual device
  matrix (320×568, 360×800, 390×844, 430×932 + tablet), owned by **U-13.2**.
- **"Heroicons/Lucide" icon libraries** — the app already uses `@expo/vector-icons` (Material
  Icons), audited clean in U-00.2 (zero emoji-as-icon findings). Do not switch icon sets.

The raw tool output is kept below **unedited**, exactly as generated, so the deviation is
traceable — same rule the project applies to Figma deviations (anexo §1.2: "toda desviación se
registra, nunca se corrige en silencio").

---

## 1. Raw tool output (unedited — see §0 for what actually applies)

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#0F172A` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#1E293B` | `--color-secondary` |
| On Secondary | `#FFFFFF` | `--color-on-secondary` |
| Accent/CTA | `#22C55E` | `--color-accent` |
| On Accent/CTA | `#0F172A` | `--color-on-accent` |
| Background | `#020617` | `--color-background` |
| Foreground | `#F8FAFC` | `--color-foreground` |
| Card | `#0E1223` | `--color-card` |
| Card Foreground | `#F8FAFC` | `--color-card-foreground` |
| Muted | `#1A1E2F` | `--color-muted` |
| Muted Foreground | `#94A3B8` | `--color-muted-foreground` |
| Border | `#334155` | `--color-border` |
| Destructive | `#EF4444` | `--color-destructive` |
| On Destructive | `#000000` | `--color-on-destructive` |
| Ring | `#FFFFFF` | `--color-ring` |

**Color Notes:** Dark bg + green positive indicators — directionally consistent with
`constants/colors.ts` (`success: #86EFAC`, `error.main: #F87171`), which is what U-04.1 must
actually tokenize.

### Typography (not applicable — see §0)
Fira Code / Fira Sans. **Rejected — project uses a single typeface, see the section above.**

### Spacing scale (tool)
`4 / 8 / 16 / 24 / 32 / 48 / 64` px — **not applicable**, the anexo already fixes a different scale
(`4, 8, 12, 16, 20, 24, 32, 40, 48`) as the U-04.1 target. Use the anexo's.

### Pattern, CSS component specs, "Enterprise Gateway" section
**Not applicable — web marketing pattern, discarded, see §0.**

### Pre-Delivery Checklist (tool, generic)
- [ ] No emojis as icons *(already true, audited U-00.2)*
- [ ] Icons from a consistent set *(already true — Material Icons via `@expo/vector-icons`, not
  Heroicons/Lucide)*
- ~~`cursor-pointer` on all clickable elements~~ *(not applicable, no cursor on mobile)*
- [ ] Hover/press states with transitions 150–300ms *(RN: `Pressable` press feedback, per U-04.2
  which specifies 120–220ms — narrower and intentional, use U-04.2's number)*
- [ ] Contrast 4.5:1 minimum *(applies — this is U-04.1's cierre criterion too)*
- [ ] Focus states visible *(RN: use `accessibilityState`/focus ring equivalents, per U-13.3)*
- [ ] `prefers-reduced-motion` respected *(RN: `AccessibilityInfo.isReduceMotionEnabled()`)*
- ~~Responsive: 375/768/1024/1440px~~ *(not applicable — use the anexo's device matrix, U-13.2)*

---

## 2. Reconciled color role → anexo token mapping (histórico: los valores vigentes están al principio)

**Filled in by U-04.1 (2026-08-15)** — `src/shared/theme/colors.ts` is now the real source, built
by re-exporting `constants/colors.ts` under the anexo §5.1 names (no new hex introduced). Two
entries below correct the placeholder mapping this table originally guessed before the token file
existed — the placeholder's hex didn't actually match the anexo §5.1 table for `brandStrong`/
`textSecondary`; the exact source (verified against the literal hex in the anexo) is:

| Generic role (tool) | Anexo §5.1 token | Actual source in `constants/colors.ts` |
|---|---|---|
| Background | `canvas` | `backgrounds.base` (`#18181B`) |
| Card | `surface` / `surfaceElevated` | `backgrounds.medium` (`#27272A`) / `backgrounds.light` (`#35353B`) |
| Primary / Accent | `brand` | `primary.main` (`#67E8F9`) |
| Accent surface/border | `brandStrong` | `backgrounds.primary` (`#155E75`) — **not** `primary.medium` as this table first guessed |
| Foreground | `textPrimary` | `textsAndIcons.main` (`#FAFAFA`) |
| Muted Foreground (secondary) | `textSecondary` | `textsAndIcons.inputsLabel` (`#E4E4E7`) — **not** `.medium` as this table first guessed |
| Muted Foreground (tertiary) | `textMuted` | `textsAndIcons.dark` (`#A1A1AA`) |
| Border | `border` | `borders.main` (`#71717A`) |
| Accent/CTA (green) | `positive` | `success` (`#86EFAC`) |
| Destructive | `negative` | `error.main` (`#F87171`) |
| Warning | `warning` | `complements.yellow` (`#FDA23B`) |
| On Primary/Accent | `onBrand` | `textsAndIcons.onColor` (`#18181B`) |

All pairs above are validated in contrast at their real usage (`src/shared/theme/colors.test.ts`):
every text-on-surface pair clears WCAG AA normal text (≥4.5:1, `textMuted` is the tightest at
4.75:1 on `surfaceElevated`), `onBrand` on `brand` clears 12.2:1, and `border` on `canvas` clears
the 3:1 floor for non-text UI components.

---

## 3. Design dials used for this pass

None (`--variance`/`--motion`/`--density` left at default). If a future session wants a denser
dashboard read for Reportes/Plan (U-10.1, U-08.1), re-run with `--density 8`; do not hand-edit the
spacing table above without a query behind it.

---

## 4. Supplemental domain queries run in this same pass (on-topic, RN-specific)

Unlike the `--design-system` pass, these came back directly applicable — kept as citable
references for the pending sessions in `docs/SKILLS_UI_UX_EASY_EXPENSES_DEV.md`:

- `"accessibilityLabel touch safe-areas" --domain web` → touch target sizing is **Critical**
  severity: 44pt iOS / 48dp Android via `Platform.select`, never one cross-platform constant.
  Directly matches U-04.2's `IconButton` requirement (48dp hit area).
- `"icon button accessible label touch target" --domain icons` → icon-only controls need
  `accessibilityLabel`; matches the already-documented AppTextInput password-icon gap (U-04.3).
- `"accessible bar chart category breakdown" --domain chart` → category comparisons (≤15
  categories) → bar chart, never color-only encoding, with a sortable-table + summary fallback.
  Directly matches U-10.1/U-10.2's "resumen textual equivalente, mismo selector de datos" cierre.

---

*This file was generated by `ui-ux-pro-max` and hand-reconciled against the project's own design
authority the same day. If it drifts from `ANEXO_UI_UX_EASY_EXPENSES_DEV.md` again in a future
regeneration (`--force`), re-apply §0 before trusting the raw output.*
