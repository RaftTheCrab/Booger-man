# Design

**Pick when:** "make pretty", ui, ux, look, feel, layout, color, palette, font, logo, poster, brand, svg, icon, "looks bad", "make it pop".

Design is decisions, not vibes. Pick a direction, write it down as tokens, apply everywhere, check contrast.

## Step 1 - Decisions (before styling anything)
- Who reads it, where (web / phone / print / logo), what single action matters most.
- Pick 3 mood words and one direction (Swiss grid, editorial, brutalist, soft rounded, glassy dark, retro terminal...). One direction, stick with it.
- Brand or existing site in the repo? Find its tokens / logo / colors first and match them.

## Step 2 - Tokens (single source of truth)
- Type: max 2 families (1 is fine). Scale ratio 1.2-1.333 (12, 14, 16, 20, 25, 31, 39 px). Body >= 16px on web, line-height 1.4-1.6, line length 45-75ch.
- Space: 4 or 8px scale (4, 8, 12, 16, 24, 32, 48, 64). Use the scale, never random px.
- Color: 1 base surface + 1-2 neutrals + 1 accent. 60-30-10 rule. Accent only for the primary action and key highlights.
- Radius: 2-3 values. Shadow: 2-3 levels max. No one-off styles.
- Contrast: body text >= 4.5:1, large text (>= 24px, or >= 18.66px bold) and UI parts >= 3:1. Check the hex values, don't eyeball.
- Targets: touch >= 44px (24px is the WCAG floor), visible `:focus-visible` ring.

## Step 3 - Layout
- One primary action per screen. Hierarchy: title -> support -> action. If everything is bold, nothing is.
- Align to a grid. Whitespace is a feature, not waste.
- Responsive at 390 / 768 / 1280: single column on phone, max-width 1100-1280px on desktop.
- Motion: 150-250ms ease-out, animate transform/opacity only, respect `prefers-reduced-motion`.

## Output formats
- Web UI -> CSS custom properties in `:root` + components. Every color and spacing value comes from a var.
- Logo / icon / poster / illustration -> hand-written SVG with `viewBox`, real `<text>` or paths, no external images or fonts required. Render it and look at it.
- Document / PDF / deck -> use whatever tool the user has; same tokens apply (type, color, spacing).

## Look at your own work
Render it (browser / PNG). Compare to the chosen direction. Fix the 3 worst things (usually spacing, contrast, alignment). Max 2-3 passes, stop when clean.

## Done means
- tokens defined once and used everywhere
- contrast numbers checked (name the ratios)
- viewed at phone + desktop widths, or say "not visually verified"
