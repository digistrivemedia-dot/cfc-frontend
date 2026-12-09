"use client";

import * as React from "react";

/**
 * The landing page's interactions, as React state.
 *
 * These replace `interactions.js`, which drove the same behaviours by reaching
 * into the DOM with `getElementById` and toggling classes. React assumes it
 * owns the DOM; a second system mutating the same elements is how you get bugs
 * that only appear sometimes and cannot be reproduced on demand.
 *
 * Each hook here owns one behaviour, returns state, and cleans up after
 * itself. Nothing outside React touches an element.
 */

/**
 * Page scroll position, as two booleans the header and mobile bar read.
 *
 * `passive: true` matters: a scroll listener that might call
 * `preventDefault()` forces the browser to wait for it before painting, which
 * is felt as jank on a long page.
 */
export function useScrollState() {
  const [stuck, setStuck] = React.useState(false);
  const [barVisible, setBarVisible] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setStuck(y > 8);
      setBarVisible(y > 520);
    };
    onScroll(); // the page may load already scrolled
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return { stuck, barVisible };
}

/**
 * Reveal-on-scroll for the two sections that use it.
 *
 * Returns a ref to attach and whether the element has been seen. Once seen it
 * stays seen — a section that faded out again on scroll-up would be a
 * distraction rather than an entrance.
 *
 * Without `IntersectionObserver` the content is shown immediately rather than
 * hidden forever, which is the only safe failure for a reveal effect.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = React.useRef<T | null>(null);
  const [seen, setSeen] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setSeen(true);
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );

    io.observe(el);
    return () => io.disconnect();
  }, []);

  return { ref, seen };
}

/**
 * Reveal-on-scroll for every `.rv` element on the page, including ones that
 * arrive later.
 *
 * There were two observers doing this: `interactions.js` collected `.rv` once
 * at startup, and `useRevealLateContent` was added afterwards to catch the
 * tiles that arrive with the catalogue — because the grids render from a fetch
 * that resolves after startup, and a tile the first observer never saw would
 * sit at `opacity: 0` forever. An invisible category grid is the kind of
 * failure that looks like nothing at all rather than like an error.
 *
 * The second observer existed only to avoid editing the transcribed
 * `interactions.js`. With that file gone there is no reason for two, so this
 * is one observer that re-scans when `ready` changes.
 *
 * `.in` is still set through `classList` rather than React state, deliberately:
 * the eight `.rv` elements sit in six different sections, and threading a flag
 * to each would mean restructuring markup this phase is committed to leaving
 * untouched. Phase 3 revisits it when the markup is in scope anyway.
 */
export function useRevealAll(ready: boolean): void {
  React.useEffect(() => {
    const pending = document.querySelectorAll<HTMLElement>(".cfc-page .rv:not(.in)");
    if (pending.length === 0) return;

    // Same fallback as the prototype: without IntersectionObserver everything
    // is simply shown rather than left hidden.
    if (!("IntersectionObserver" in window)) {
      pending.forEach((el) => el.classList.add("in"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        }
      },
      // The original's margin and threshold, so a late tile reveals at the
      // same scroll position as one that was there from the start.
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );
    pending.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ready]);
}

/**
 * A popover that closes on outside click and on Escape.
 *
 * Shared by the location picker and the search suggestion list, which had
 * near-identical open/close handling in the original.
 */
export function useDismissable<T extends HTMLElement>(): {
  ref: React.RefObject<T | null>;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
} {
  const ref = React.useRef<T | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;

    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { ref, open, setOpen };
}

/**
 * Search suggestions, from the real catalogue.
 *
 * `interactions.js` matched against a hardcoded list of 24 services written
 * into that file. The catalogue is not 24 services and does not have those
 * prices, so the suggestion list could offer something the app does not sell —
 * and would drift further every time a service was added.
 *
 * `suggestServices()` searches the same fixtures every other screen reads,
 * ordered by booking count, so the list leads with what people actually book.
 */
export function useSuggestions(query: string) {
  const [items, setItems] = React.useState<
    { id: string; name: string; subCategoryName: string }[]
  >([]);
  const [active, setActive] = React.useState(-1);

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setItems([]);
      setActive(-1);
      return;
    }

    // Debounced: a request per keystroke is wasteful against a real backend
    // and arrives out of order often enough to show stale results.
    let live = true;
    const timer = window.setTimeout(() => {
      void import("@cfc/mocks").then(({ suggestServices }) =>
        suggestServices(q, 6)
          .then((rows) => {
            if (live) {
              setItems(rows);
              setActive(-1);
            }
          })
          .catch(() => {
            if (live) setItems([]);
          }),
      );
    }, 180);

    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return { items, active, setActive };
}

/**
 * Voice search.
 *
 * The Web Speech API is Chrome, Edge and Safari only — never Firefox — so the
 * mic is offered only where it exists. Where it does not, a short scripted
 * sequence shows what the feature does rather than a dead button.
 *
 * `en-IN` matters: the same sentence recognised as en-US mangles Indian place
 * names and service words often enough to be useless.
 */
export function useVoiceSearch(onTranscript: (text: string) => void) {
  const [supported, setSupported] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [status, setStatus] = React.useState("");
  const recognition = React.useRef<any>(null);
  const timers = React.useRef<number[]>([]);

  React.useEffect(() => {
    const w = window as any;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      timers.current.forEach(window.clearTimeout);
      if (recognition.current) {
        try {
          recognition.current.stop();
        } catch {
          // Already stopped, or never started.
        }
      }
    };
  }, []);

  const clearTimers = React.useCallback(() => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  }, []);

  /** What the feature does, for browsers that cannot do it. */
  const runDemo = React.useCallback(() => {
    clearTimers();
    setListening(true);
    setStatus('Listening. Try saying "my tap is leaking"');
    timers.current.push(
      window.setTimeout(() => setStatus('Heard: "my tap is leaking"'), 2200),
    );
    timers.current.push(
      window.setTimeout(() => {
        onTranscript("Tap and mixer repair");
        setListening(false);
        setStatus("Found 3 plumbing services near you");
      }, 3400),
    );
    timers.current.push(window.setTimeout(() => setStatus(""), 6400));
  }, [clearTimers, onTranscript]);

  const toggle = React.useCallback(() => {
    if (listening) {
      clearTimers();
      if (recognition.current) {
        try {
          recognition.current.stop();
        } catch {
          // Already stopped.
        }
      }
      setListening(false);
      setStatus("");
      return;
    }

    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      runDemo();
      return;
    }

    try {
      const rec = new SR();
      recognition.current = rec;
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      rec.onstart = () => {
        setListening(true);
        setStatus("Listening. Say the problem in your own words");
      };
      rec.onresult = (e: any) => {
        let text = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          text += e.results[i][0].transcript;
        }
        onTranscript(text);
        setStatus("Heard: " + text);
      };
      rec.onerror = () => {
        setListening(false);
        runDemo();
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      runDemo();
    }
  }, [listening, clearTimers, runDemo, onTranscript]);

  return { supported, listening, status, toggle };
}

/**
 * The four behaviours `use-landing.ts` does not yet cover.
 *
 * Found by auditing `interactions.js` section by section rather than trusting
 * the earlier hook list. Without these, Phase 1 would delete behaviour rather
 * than port it.
 */

/**
 * The seamless testimonial marquee.
 *
 * The original cloned every child once at runtime so the track could scroll
 * continuously without a visible jump at the seam. In React the duplicate is
 * rendered from the same data instead — no DOM mutation, and the clone can
 * never drift from the original because there is only one source.
 *
 * The copy is `aria-hidden`: a screen reader that read every testimonial twice
 * would be worse than one that read them once.
 */
export function useMarquee<T>(items: T[]): { items: T[]; duplicate: T[] } {
  return { items, duplicate: items };
}

