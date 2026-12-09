const containerQueries = require("@tailwindcss/container-queries");
const plugin = require("tailwindcss/plugin");

/**
 * Archivo's variable width axis, as three utilities.
 *
 * Tailwind v3 has no font-stretch utilities, and claude.md pins exactly three
 * width values. Generating them here means a screen writes `width-condensed`
 * rather than an arbitrary `[font-stretch:87%]`, which keeps the
 * no-arbitrary-values lint rule enforceable.
 */
const fontWidth = plugin(({ addUtilities, theme }) => {
  const widths = theme("fontStretch") ?? {};
  addUtilities(
    Object.fromEntries(
      Object.entries(widths).map(([name, value]) => [
        `.width-${name}`,
        { "font-stretch": value },
      ]),
    ),
  );
});

/**
 * Hides a scrollbar without disabling the scrolling.
 *
 * A horizontally scrolling strip — a tab bar, a filter row — needs to scroll on
 * a phone but should not show a scrollbar cutting across the design. This is
 * not a stock Tailwind utility, so writing `scrollbar-none` without defining it
 * silently generates nothing, which is the failure the closed scale exists to
 * prevent. Defined here so it is real.
 */
/**
 * A `coarse:` variant for touch pointers.
 *
 * Tailwind v3 has no pointer-media variant (v4 added `pointer-coarse`), so
 * writing one without defining it generates nothing at all. This makes it
 * real: `coarse:h-touch` applies only where the primary input is a finger.
 *
 * It is a POINTER query, not a width one. A 390px browser window on a desktop
 * still has a mouse and keeps the tight hit areas; a tablet at 1024px gets the
 * large ones. That is the right axis for touch targets - width is a proxy for
 * it, and a poor one.
 */
const coarsePointer = plugin(({ addVariant }) => {
  addVariant("coarse", "@media (pointer: coarse) { & }");
});

const scrollbarNone = plugin(({ addUtilities }) => {
  addUtilities({
    ".scrollbar-none": {
      "scrollbar-width": "none",
      "-ms-overflow-style": "none",
      "&::-webkit-scrollbar": { display: "none" },
    },
  });
});

/**
 * Shared Tailwind preset (v3). Every app extends this and adds nothing but its
 * own content paths.
 *
 * Colours resolve through CSS custom properties declared in @cfc/tokens, so a
 * palette change is a values-only edit to one file.
 *
 * Palette is "Cobalt": navy structure, teal action, white content. Two teals
 * exist and they are not interchangeable — `brand` is the identity colour and
 * fails contrast below 24px, `action` is the same hue at AA and is the only one
 * legal on text and small controls. See @cfc/tokens for the full rationale.
 *
 * The scales here are deliberately CLOSED. The default Tailwind palette is
 * replaced rather than extended, so `slate-500`, `gray-100` and `#888` are not
 * reachable from an app. Spacing has eight steps, type has six, radius has
 * three. If a value is genuinely needed it is added here as a named token first
 * — never as an arbitrary value in an app.
 *
 * `hsl(var(--x) / <alpha-value>)` is not used because the tokens are authored as
 * hex for legibility in review. Opacity utilities on these colours are therefore
 * unavailable by design — an opacity variant of a brand colour is a new token,
 * not a modifier.
 */

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      inherit: "inherit",

      // Content -------------------------------------------------------------
      ink: {
        DEFAULT: "var(--color-ink)",
        muted: "var(--color-ink-muted)",
        faint: "var(--color-ink-faint)",
      },
      canvas: "var(--color-canvas)",
      surface: "var(--color-surface)",
      border: {
        DEFAULT: "var(--color-border)",
        soft: "var(--color-border-soft)",
        strong: "var(--color-border-strong)",
      },
      scrim: "var(--color-scrim)",
      // For a chip or control laid over a photo. `bg-ink/75` was the attempt
      // before this existed, and opacity modifiers do not work on a var()
      // colour — the utility generated nothing and the badge lost its
      // background entirely.
      "on-media": "var(--color-on-media)",

      // Structure — the navy rail. Never a button, link, or data mark.
      structure: {
        DEFAULT: "var(--color-structure)",
        raised: "var(--color-structure-raised)",
        active: "var(--color-structure-active)",
        muted: "var(--color-structure-muted)",
        line: "var(--color-structure-line)",
      },
      "on-structure": {
        DEFAULT: "var(--color-on-structure)",
        muted: "var(--color-on-structure-muted)",
        faint: "var(--color-on-structure-faint)",
      },

      // Brand — identity only. Legal as a fill on a surface 24px or larger:
      // the logo mark, a hero button, a category tile. Never text, never a
      // border, never a control below 24px. Use `action` for those.
      brand: {
        DEFAULT: "var(--color-brand)",
        bright: "var(--color-brand-bright)",
        deep: "var(--color-brand-deep)",
      },

      // Action — every button, link, icon and control. AA at 12px.
      action: {
        DEFAULT: "var(--color-action)",
        hover: "var(--color-action-hover)",
        press: "var(--color-action-press)",
        subtle: "var(--color-action-subtle)",
        line: "var(--color-action-line)",
      },

      // Foreground on a filled action or brand surface. Declared separately
      // from `surface` so a themed background can never invert a button label
      // into invisibility.
      "on-action": "var(--color-on-action)",

      // Status — neutral is the default. Colour is the exception. -----------
      neutral: {
        DEFAULT: "var(--color-neutral)",
        subtle: "var(--color-neutral-subtle)",
        // A bottom tab bar's own fill — darker than `subtle`. Additive, and
        // consumer-only in practice — no other app has a tab bar today.
        strong: "var(--color-neutral-strong)",
      },
      // Live — online, in progress, tracking. A state, not an outcome.
      live: {
        DEFAULT: "var(--color-live)",
        ink: "var(--color-live-ink)",
        subtle: "var(--color-live-subtle)",
        line: "var(--color-live-line)",
      },
      // Clock — a countdown is running. SLA windows, accept timers, expiry.
      clock: {
        DEFAULT: "var(--color-clock)",
        ink: "var(--color-clock-ink)",
        subtle: "var(--color-clock-subtle)",
        line: "var(--color-clock-line)",
      },
      // Critical — money lost, access revoked, a transfer that failed.
      critical: {
        DEFAULT: "var(--color-critical)",
        hover: "var(--color-critical-hover)",
        ink: "var(--color-critical-ink)",
        subtle: "var(--color-critical-subtle)",
        line: "var(--color-critical-line)",
      },
      star: "var(--color-star)",
      // ── Promotional accent ──────────────────────────────────────────────
      // ADDITIVE, and consumer-only in practice. No existing key changes.
      //
      // The client's approved home design spends orange in exactly four
      // places - HOT badges, the "most booked" badge, the pro-band eyebrow
      // and the live-ETA pill. Its job is to mark what must NOT read as teal:
      // an earlier version used a teal badge on a teal icon tile and it was
      // invisible, which is what the badge exists to avoid.
      //
      // It is NOT a status colour. `critical`/`danger` mean something has
      // gone wrong, `clock` means waiting - reusing either for a promotional
      // badge would make both names lie. Hence a key of its own.
      //
      // Pro and Admin never reference it. An unused scale entry emits no CSS,
      // so their bundles are byte-identical. The VALUE is defined only in the
      // consumer's brand.css; the shared tokens leave it undefined, so a
      // `bg-promo` written in Pro or Admin would resolve to nothing and be
      // caught immediately rather than silently painting something.
      promo: {
        DEFAULT: "var(--color-promo)",
        bright: "var(--color-promo-bright)",
        subtle: "var(--color-promo-subtle)",
      },
      disabled: {
        DEFAULT: "var(--color-disabled-surface)",
        ink: "var(--color-disabled-ink)",
      },

      // Legacy status aliases.
      //
      // The consumer app and the unmigrated admin screens still write
      // `bg-success-subtle`, `text-danger`, `bg-go`. Each maps onto its Cobalt
      // equivalent so the rename lands screen by screen instead of as one
      // breaking change. Remove an alias once nothing references it.
      success: {
        DEFAULT: "var(--color-live-ink)",
        subtle: "var(--color-live-subtle)",
      },
      warning: {
        DEFAULT: "var(--color-clock-ink)",
        subtle: "var(--color-clock-subtle)",
      },
      danger: {
        DEFAULT: "var(--color-critical-ink)",
        hover: "var(--color-critical-hover)",
        subtle: "var(--color-critical-subtle)",
      },
      gain: {
        DEFAULT: "var(--color-clock)",
        subtle: "var(--color-clock-subtle)",
      },
      go: {
        DEFAULT: "var(--color-live)",
        hover: "var(--color-live-ink)",
        subtle: "var(--color-live-subtle)",
      },

      // Chart series. Action teal leads; navy follows.
      series: {
        1: "var(--color-series-1)",
        2: "var(--color-series-2)",
        3: "var(--color-series-3)",
        4: "var(--color-series-4)",
        5: "var(--color-series-5)",
        6: "var(--color-series-6)",
      },
    },

    // 4px base. Nothing between these steps.
    spacing: {
      0: "0px",
      px: "1px",
      1: "4px",
      2: "8px",
      3: "12px",
      4: "16px",
      // 20px exists ONLY for the icon scale (16/20/24). It is not a spacing
      // step — padding and gaps go 16 → 24.
      5: "20px",
      6: "24px",
      8: "32px",
      12: "48px",
      // ── Section rhythm ────────────────────────────────────────────────
      // ADDITIVE, same reasoning as the weights above: no existing step is
      // redefined, so `p-12` and everything below it are unchanged.
      //
      // 48px was the ceiling, which meant no screen could put more than 48px
      // between two sections - so an eleven-section page read as one flat
      // scroll with no chapter breaks. The approved home design uses 68px
      // section padding; these are the steps that make that expressible as a
      // utility rather than an inline style.
      16: "64px",
      20: "80px",
      24: "96px",
      touch: "44px", // minimum target on consumer and pro
      // The pro app's primary action — ACCEPT, I'M HERE, COMPLETE JOB. A pro
      // presses these one-handed, standing, often in daylight, and getting one
      // wrong costs them money. 56px is the smallest that is comfortably
      // thumb-safe without aiming; `touch` (44px) is a MINIMUM, not a target.
      "touch-lg": "56px",
      // Large fixed-height panels: the map surface, a full-height chart
      // panel. Not a spacing step — deliberately named so it cannot be
      // confused for one.
      panel: "min(640px, 70vh)",
    },

    borderRadius: {
      none: "0px",
      pill: "var(--radius-pill)",
      control: "var(--radius-control)",
      card: "var(--radius-card)",
      full: "9999px", // avatars only
    },

    fontSize: {
      display: ["32px", { lineHeight: "38px" }],
      title: ["22px", { lineHeight: "28px" }],
      heading: ["17px", { lineHeight: "24px" }],
      body: ["15px", { lineHeight: "22px" }],
      small: ["13px", { lineHeight: "18px" }],
      caption: ["12px", { lineHeight: "16px" }],

      // The desktop half of the scale.
      //
      // The six steps above were authored for a 390px phone and were the ONLY
      // steps that existed, so a page title was 22px whether it sat on a phone
      // or across a 1440px monitor. That is the single loudest tell that a
      // layout is a phone design stretched wide: the grid gets roomier and the
      // words do not grow with it.
      //
      // These are the paired large ends, used as `text-title md:text-title-lg`.
      // They are deliberately NOT a separate scale — each one is the same role
      // one size up, so a screen never has to invent a value, and the closed
      // scale still holds.
      //
      // Ratios stay modest (~1.3x at the top, 1.0 at the bottom). A marketing
      // page can shout; a page where somebody is choosing what to pay for
      // should not. `body` and below do not grow at all — 15px body text is
      // already correct at every width, and enlarging it would push content
      // below the fold for no gain in readability.
      "display-lg": ["44px", { lineHeight: "50px" }],
      "title-lg": ["30px", { lineHeight: "36px" }],
      "heading-lg": ["20px", { lineHeight: "28px" }],
    },

    fontWeight: {
      normal: "400",
      medium: "500",
      semibold: "600",
      // ── Display weights ───────────────────────────────────────────────
      // ADDITIVE. `normal`/`medium`/`semibold` are untouched, so every
      // existing `font-semibold` in all three apps resolves to exactly the
      // same 600 it always has. Nothing re-renders differently anywhere.
      //
      // These exist because the consumer app is a shopfront and the scale
      // above was written for an operations console. The original comment
      // reasoned that "a page where somebody is choosing what to pay for
      // should not shout" - true of an admin table, wrong of a marketplace
      // home screen, where the headline IS the product. Capping at 600 meant
      // real bold did not exist anywhere in the product, and the client-
      // approved home design uses 700 and 800 throughout.
      //
      // Pro and Admin simply never use these keys. An unused scale entry
      // emits no CSS, so their bundles are byte-identical.
      bold: "700",
      extrabold: "800",
    },

    boxShadow: {
      none: "none",
      sm: "var(--shadow-sm)",
      md: "var(--shadow-md)",
      lg: "var(--shadow-lg)",
    },

    screens: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
    },

    extend: {
      fontFamily: {
        sans: ["var(--font-archivo)", "system-ui", "sans-serif"],
      },

      // ── The marketing page's 2px rhythm ───────────────────────────────
      //
      // The signed-out landing page came from a standalone prototype built on
      // a 2px grid, where this scale is 4px and deliberately closed ("Nothing
      // between these steps", above). Converting it needs those in-between
      // values to be expressible.
      //
      // They are NOT added to `spacing`. `spacing` is replaced rather than
      // extended, so adding steps to it would reverse that decision for all
      // three apps in order to serve one page - and `p-2.5` would then be
      // reachable on every admin table, which is exactly what the closed
      // scale exists to prevent.
      //
      // Instead they sit as `padding` and `gap` additions, named for the page
      // they belong to. `p-marketing-sm` reads as a deliberate borrowing;
      // `p-2.5` would read as a step everyone may use.
      //
      // The padding values live in the single `padding` block further down,
      // NOT in a second one here. A duplicate key in the same object silently
      // overwrites the first - which is what happened on the first attempt:
      // all seven resolved to `undefined`, the build succeeded, the CSS hash
      // gate passed, and every one of them compiled to nothing.
      //
      // Only values used FIVE OR MORE times are tokens. The singletons -
      // 34px, 42px, 50px, 54px, 66px, one use each - stay as arbitrary
      // values at their call site, where the comment explaining them is
      // still next to them. A token for a number used once is an alias, not
      // a system.
      gap: {
        "marketing-xs": "6px",
        "marketing-sm": "10px",
        "marketing-md": "14px",
        "marketing-lg": "18px",
        "marketing-xl": "22px",
        "marketing-2xl": "26px",
      },
      // Archivo variable width axis. Three values, never interpolated between.
      // 87 admin tables · 100 default · 112 display moments.
      //
      // Exposed as utilities rather than raw font-stretch so a screen writes
      // `width-condensed` and the arbitrary-value lint rule stays enforceable.
      fontStretch: {
        condensed: "87%",
        normal: "100%",
        expanded: "112%",
      },
      // Active nav marker on the navy sidebar: 3px teal left bar.
      borderWidth: {
        nav: "3px",
      },
      outlineWidth: {
        focus: "var(--focus-ring-width)",
      },
      outlineOffset: {
        focus: "var(--focus-ring-offset)",
      },
      outlineColor: {
        focus: "var(--color-focus-ring)",
        "focus-on-structure": "var(--color-focus-ring-on-structure)",
      },

      // Elevation order. Every overlay previously hardcoded z-50, so a sheet
      // over a dialog, or a tooltip over a popover, resolved by DOM order
      // alone. Named steps make the intended stack explicit.
      zIndex: {
        sticky: "var(--z-sticky)",
        header: "var(--z-header)",
        "drawer-scrim": "var(--z-drawer-scrim)",
        drawer: "var(--z-drawer)",
        "dialog-scrim": "var(--z-dialog-scrim)",
        dialog: "var(--z-dialog)",
        popover: "var(--z-popover)",
        toast: "var(--z-toast)",
        tooltip: "var(--z-tooltip)",
      },

      // Fixed component dimensions.
      //
      // `spacing` is REPLACED rather than extended, and width/height inherit
      // from it, so `w-56`, `h-14`, `size-9` and friends silently generated no
      // CSS at all. That had already shipped: the sidebar had no width, avatars
      // had no size, and several dropdowns had no minimum. These are the real
      // dimensions those places need, named so a reviewer can see what each one
      // is for and so the closed-scale rule still holds.
      width: {
        rail: "240px", // desktop sidebar
        "rail-drawer": "288px", // mobile drawer
        menu: "224px", // dropdown / filter popover
        "menu-wide": "240px",
        search: "224px", // command bar trigger
        // The switch track. Its width and the thumb's travel have to agree, so
        // both are named here rather than reaching for off-scale steps that
        // silently generate nothing.
        switch: "40px",
        prose: "320px", // empty-state copy
        // Fixed columns inside a list row, so a clock and an amount line up
        // down the queue instead of jittering with their content.
        clock: "64px",
        amount: "80px",
        // Skeleton runs, named by how much text they stand in for. A loading
        // column should suggest the shape of its content, and the closed
        // spacing scale has nothing between 48px and a full width.
        // Consumer cards in a snapping strip. Sized so the next card is
        // visibly clipped at 390px - that overhang is the affordance telling
        // a thumb there is more to the right.
        "card-service": "264px",
        "card-category": "104px",
        "line-xs": "80px",
        "line-sm": "96px",
        "line-md": "128px",
        "line-lg": "160px",
        "line-xl": "192px",
        "line-2xl": "256px",
        // The pro app's docked action panel. On mobile the primary decision is
        // a sticky bottom bar; at `lg:` it becomes this column beside the
        // content. One value, so all 35 screens dock identically.
        "action-panel": "320px",
      },
      height: {
        bar: "56px", // top bars and mobile header
        // The consumer desktop header carries a brand, a location, a search
        // field and an account block on one line, so it needs more room than
        // the admin bar, which carries only a breadcrumb.
        "bar-lg": "64px",
        field: "36px", // popover search field
        // Skeleton blocks standing in for a card that has not loaded.
        "block-xs": "64px",
        "block-sm": "128px",
        "block-md": "160px",
        "block-lg": "384px",
        // A document in the KYC viewer — a scan or an embedded PDF. Viewport
        // relative because the thing being read is someone's Aadhaar number,
        // and a fixed pixel height either crops it on a laptop or wastes two
        // thirds of a desktop screen.
        document: "60vh",
      },
      minWidth: {
        search: "224px",
        // A dropdown or select panel is never narrower than its trigger group.
        menu: "128px",
      },
      maxHeight: {
        // A dropdown list — combobox options, a filter's checkboxes. Scrolls
        // past this instead of running down the page.
        "block-sm": "256px",
        // A select list scrolls past this rather than filling the viewport.
        "block-lg": "384px",
        // Matches `height.document`: an image sizes to its own aspect ratio up
        // to this cap, while an embedded PDF takes the height outright.
        document: "60vh",
      },

      aspectRatio: {
        // Service and category card artwork. Named so the ratio is a design
        // decision in one place rather than an arbitrary value per card.
        card: "4 / 3",
        banner: "5 / 2",
        // The mobile app's home-screen category grid tile — taller than
        // wide (≈0.78), distinct from `card` which is landscape. A new name
        // rather than changing `card`'s value, since `card` already has
        // other callers that are correctly landscape.
        tile: "39 / 50",
        // The mobile app's All Services category grid tile — near-square
        // (≈0.92, mobile's own `grid.services.aspectRatio` 102.3/111.2),
        // distinct from the taller `tile` the home screen's four curated
        // category tiles use.
        "tile-wide": "102 / 111",
      },

      maxWidth: {
        prose: "320px",
        // Skeleton lines, and any label that should cap rather than fix its
        // width: the same length on a wide row, shrinking instead of
        // overflowing on a narrow one.
        //
        // These mirror the same names in `width`, but Tailwind does NOT share
        // width values with maxWidth - `max-w-line-sm` generated no CSS at all
        // until this line existed, so a capped field was silently full-width.
        "line-sm": "96px",
        "line-md": "128px",
        "line-xl": "192px",
        "line-2xl": "256px",
        // A drawer holding a conversation rather than a summary: a ticket
        // thread, a reply box. The default sheet (448px) wraps a sentence
        // every few words.
        detail: "640px",
        // The page container, matching the app bar exactly.
        //
        // The consumer header and its page content must share one width or
        // the content sits visibly offset against the nav above it. That
        // width is 1180px, and neither `max-w-screen-lg` (1024) nor
        // `max-w-screen-xl` (1280) is it - which is why this had to be a
        // hand-written `.cfc-wrap` class until now.
        //
        // ADDITIVE, and safe for Pro and Admin. `maxWidth` lives inside
        // `extend`, so this adds a name without changing any existing one;
        // neither app (nor `packages/ui`, which both of them also scan)
        // writes `max-w-wrap`, and Tailwind only emits CSS for classes it
        // finds in the files an app scans. Their output is unchanged.
        wrap: "1180px",
      },
      size: {
        // A round icon tile - a category glyph, a trust mark, an avatar
        // stand-in. 40px is the smallest that reads as deliberate rather than
        // cramped, and it clears the 44px touch rule when it is a link.
        tile: "40px",
        "tile-lg": "80px",
        mark: "28px", // brand mark in the rail
        avatar: "36px",
        emblem: "80px", // auth panel roundel
        logo: "112px", // client logo on the auth panel
        "ring-sm": "256px", // auth panel backdrop rings
        "ring-md": "384px",
        "ring-lg": "560px",
        "qr-zoom": "256px", // enlarged payment QR dialog
      },
      // Backdrop washes sit outside their container on purpose. Positive
      // value; the utility carries the minus (-bottom-wash).
      padding: {
        // ── The marketing page's 2px rhythm ─────────────────────────────
        // See the note beside `gap` above for why these are named rather than
        // added to `spacing`, and why only the values used five or more times
        // are here.
        "marketing-xs": "6px", // control insets, chip padding
        "marketing-sm": "10px", // the most common - card and field padding
        "marketing-md": "14px",
        "marketing-lg": "18px", // section inner padding
        "marketing-xl": "22px",
        "marketing-2xl": "26px",
        "marketing-3xl": "46px", // hero block
        // ────────────────────────────────────────────────────────────────
        // Clears the fixed mobile tab strip. The bar is 56px plus the iOS
        // safe-area inset, so content needs at least that much room beneath
        // it or the last row sits under the bar.
        "tab-bar": "80px",
        // The generous inner padding of an auth or marketing panel, where the
        // page has one job and room to breathe.
        panel: "40px",
        "panel-lg": "64px",
        // Clears the pro app's fixed 240px desktop rail. `width.rail` is the
        // rail itself; Tailwind does not share width values with padding, so
        // the same number is named here for the content beside it.
        rail: "240px",
        // Clears the pro app's mobile action bar — a 56px primary button plus
        // its 16px padding on both sides, plus the tab strip beneath it.
        "action-bar": "88px",
        // Both bottom bars at once: the consumer tab strip (80) plus the
        // checkout bar above it (88). On a phone a signed-in customer with
        // something in the basket has both, and the page has to clear the pair
        // — reserving only one of them leaves the end of the page underneath
        // the other. Named because the two allowances must add up, and the
        // closed scale has nothing near 168px.
        bars: "168px",
      },

      inset: {
        // Sticks an element directly below a top bar. `bar` and `bar-lg` are
        // heights, and Tailwind does not share those with inset, so the same
        // two values are named here as well.
        bar: "56px",
        // Named `bar-tall` rather than `bar-lg`: a utility ending in a
        // breakpoint name (`top-bar-lg`) is ambiguous to Tailwind's parser and
        // silently generates nothing at all.
        "bar-tall": "64px",
        wash: "128px",
        // The pro app's fixed desktop rail width, so a sticky element can be
        // positioned from the rail's inner edge rather than the viewport's.
        rail: "240px",
        // Sits an element directly ABOVE the mobile tab strip - the pro app's
        // action bar. `padding.tab-bar` is the same 80px, but Tailwind does not
        // share padding values with inset, so `bottom-tab-bar` generated no
        // CSS at all until this existed.
        "tab-bar": "80px",
      },

      // Named grid templates.
      //
      // Arbitrary values are banned by lint, so a layout used across many
      // screens is named here rather than written as `grid-cols-[...]` in each
      // one. `action` is the pro app's content-plus-docked-panel split: the
      // content column may shrink, the action panel never does.
      gridTemplateColumns: {
        action: "minmax(0, 1fr) 320px",
        // The consumer detail split: content that may shrink, beside a
        // booking/summary card that must not. Service detail improvised this
        // as `lg:grid-cols-[minmax(0,1fr)_360px]`, which is exactly the
        // arbitrary value the closed scale exists to prevent — and it was the
        // only one of its kind, so nothing else could match it.
        detail: "minmax(0, 1fr) 360px",
        // The mirror image: a filter rail beside a results grid. Browse
        // screens put sort and narrowing controls in the content column on a
        // phone and in this rail from `lg`.
        browse: "240px minmax(0, 1fr)",
      },

      // Named so a progress bar or meter can animate its fill without an
      // arbitrary `transition-[width]`.
      transitionProperty: {
        size: "width, height",
      },

      // Switch thumb travel: track width, less the thumb and both insets.
      translate: {
        switch: "18px",
      },

      /**
       * Entrance animations.
       *
       * `animate-in` was used by the consumer booking confirmation — the tick
       * that appears once a booking succeeds — but was never defined here, so
       * the class generated no CSS and the tick simply appeared. The calling
       * screen already guards it behind `usePrefersReducedMotion`, so the
       * animation is only ever applied to someone who has not asked their
       * system to stop moving things.
       */
      keyframes: {
        "cfc-pop-in": {
          "0%": { opacity: "0", transform: "scale(0.8)" },
          "60%": { opacity: "1", transform: "scale(1.05)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        in: "cfc-pop-in var(--duration-base) var(--ease-out) both",
      },

      transitionDuration: {
        fast: "var(--duration-fast)",
        base: "var(--duration-base)",
        slow: "var(--duration-slow)",
        carousel: "var(--duration-carousel)",
      },
      transitionTimingFunction: {
        out: "var(--ease-out)",
        "in-out": "var(--ease-in-out)",
      },
    },
  },
  plugins: [containerQueries, fontWidth, scrollbarNone, coarsePointer],
};
