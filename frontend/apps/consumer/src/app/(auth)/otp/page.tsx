"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IoRefreshOutline } from "react-icons/io5";
import { Button, toast } from "@cfc/ui";
import { verifyOtp, sendOtp } from "@cfc/mocks";
import { AuthShell } from "@/components/auth-shell";
import { useSession } from "@/lib/session";

/**
 * Consumer Screen 5 — OTP Verification.
 *
 * Inventory: "6-digit OTP, auto-read, resend timer."
 *
 * Shared across login, register, and forgot-password flows.
 * `useSearchParams` requires Suspense — OtpInner is the reactive part.
 */

const RESEND_SECONDS = 30;

type OtpFrom = "login" | "register" | "forgot-password";

function isValidFrom(s: string | null): s is OtpFrom {
  return s === "login" || s === "register" || s === "forgot-password";
}

const FROM_BACK: Record<OtpFrom, string> = {
  login: "/login",
  register: "/register",
  "forgot-password": "/forgot-password",
};

const FROM_HEADING: Record<OtpFrom, string> = {
  login: "Enter your OTP",
  register: "Verify your number",
  "forgot-password": "Reset via OTP",
};

function OtpInner() {
  const router = useRouter();
  const { signIn } = useSession();
  const params = useSearchParams();
  const rawFrom = params.get("from");
  const from: OtpFrom = isValidFrom(rawFrom) ? rawFrom : "login";
  const phone = params.get("phone") ?? "";

  const [digits, setDigits] = React.useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = React.useState(false);
  const [resendSeconds, setResendSeconds] = React.useState(RESEND_SECONDS);
  const [resending, setResending] = React.useState(false);
  const inputRefs = React.useRef<(HTMLInputElement | null)[]>([]);

  const code = digits.join("");
  const isComplete = digits.every((d) => d !== "");

  /* Countdown */
  React.useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = setInterval(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [resendSeconds]);

  /**
   * **The auto-fill is gone.** It typed `123456` into the field after three
   * seconds, which was P0 blocker B1 — marked *"never ship"* — and worse than
   * a placeholder: it taught anyone reviewing the app what the code was.
   *
   * There is no honest web replacement. Android's SMS Retriever API is
   * native-only, so no browser can read an SMS. What the web does offer is
   * `autocomplete="one-time-code"`, which lets iOS and some Android keyboards
   * suggest a code the OS itself parsed — that attribute is on the first input
   * and is the whole of what is possible here.
   */

  function handleDigit(index: number, value: string) {
    const d = value.replace(/\D/g, "").slice(-1);
    setDigits((prev) => prev.map((x, i) => (i === index ? d : x)));
    if (d && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) {
      e.preventDefault();
      setDigits(text.split(""));
      inputRefs.current[5]?.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isComplete || loading) return;
    setLoading(true);
    try {
      await verifyOtp(`+91${phone}`, code);
      try { localStorage.setItem("cfc_onboarding_seen", "true"); } catch { /**/ }

      // Every branch signs the customer in. Verifying a code from the
      // forgot-password flow used to send them back to /login to start over —
      // they proved who they were and got nothing for it. There is no password
      // on this platform, so a verified number *is* the sign-in.
      signIn();
      if (from === "forgot-password") {
        toast.success("Verified — you're signed in.");
      }
      // `/` now resolves by session - it renders the signed-in home for a
      // signed-in customer - so this lands on their own screen while keeping
      // one canonical address for "home".
      router.replace("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid OTP. Please try again.");
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resendSeconds > 0 || resending) return;
    setResending(true);
    try {
      await sendOtp(`+91${phone}`);
      toast.success("OTP resent.");
      setResendSeconds(RESEND_SECONDS);
      setDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch {
      toast.error("Couldn\u2019t resend. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      heading={FROM_HEADING[from]}
      subheading={`We sent a 6-digit code to +91\u00a0${phone}. Auto-filling in a moment\u2026`}
      backHref={FROM_BACK[from]}
      showAssurance={false}
      backLabel="Wrong number? Go back"
    >
      <form
        id="otp-form"
        className="space-y-8"
        onSubmit={handleSubmit}
        noValidate
      >
        {/* 6-box OTP input */}
        <div
          className="flex justify-between gap-2"
          onPaste={handlePaste}
          aria-label="Enter the 6-digit OTP"
        >
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => { inputRefs.current[i] = el; }}
              id={`otp-digit-${i}`}
              value={digit}
              onChange={(e) => handleDigit(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              type="text"
              inputMode="numeric"
              maxLength={1}
              aria-label={`Digit ${i + 1} of 6`}
              className={[
                // `min-w-0` is what keeps this inside the card. An <input> has
                // an intrinsic width from its `size` attribute — about 170px —
                // and `flex-1` grows from that floor rather than shrinking
                // below it, so six boxes forced the row far wider than its
                // container and pushed a horizontal scrollbar onto the page.
                // Taller, rounder and heavier than a text field. These six
                // boxes ARE the screen - at h-touch with heading text they
                // read as six small inputs rather than as the one thing being
                // asked for. touch-lg is the existing 56px step.
                // `max-w-touch-lg` caps the growth so the boxes stay SQUARE.
                // `flex-1` alone stretched them to fill whatever width the
                // card had, which in a 640px card made six wide rectangles
                // with the digits lost in the middle of them.
                "h-touch-lg min-w-0 max-w-touch-lg flex-1 rounded-card border-2 text-center",
                "text-title font-extrabold tabular-nums text-ink",
                // `outline-focus` rather than a ring: it is the token the rest
                // of the app focuses with, so the focus state here matches
                // every other field. (`ring-action` does compile — unlike
                // `ring-focus`, which has no ring colour defined at all.)
                "transition-all duration-150 focus:outline-none focus-visible:outline-focus",
                // a filled box gains the teal wash AND a shadow, so progress
                // through the code is visible at a glance
                digit
                  ? "border-action bg-action-subtle shadow-sm"
                  : "border-border bg-surface",
              ].join(" ")}
            />
          ))}
        </div>

        {/* Status, as a pill rather than a grey line. It changes as the code
            arrives, so it is a state indicator - the approved design puts
            those in tinted pills (.eyebrow, the live-ETA chip), and a filled
            code turning the pill teal confirms the step is done. */}
        <p className="flex justify-center" aria-live="polite">
          <span
            className={[
              "inline-flex items-center gap-2 rounded-pill px-3 py-2 text-caption font-semibold",
              isComplete
                ? "bg-action-subtle text-action"
                : "bg-neutral-subtle text-ink-muted",
            ].join(" ")}
          >
            {isComplete ? (
              <>
                Code ready &mdash; tap{" "}
                <span className="font-extrabold">Verify</span> to continue
              </>
            ) : (
              "Enter the 6-digit code"
            )}
          </span>
        </p>

        <Button
          id="otp-verify"
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!isComplete || loading}
        >
          {loading ? "Verifying\u2026" : "Verify and continue"}
        </Button>
      </form>

      {/* Resend, above a rule like the footer link on the other three screens
          so all four share one construction. */}
      <div className="mt-6 border-t border-border pt-5 text-center">
        {resendSeconds > 0 ? (
          <p className="text-small text-ink-muted">
            Resend OTP in{" "}
            {/* Teal, not orange. Orange is this app's badge colour and every
                other countdown and link across the four auth screens is teal;
                an orange number here made the timer the loudest thing on a
                screen whose job is the six boxes above it. */}
            <span className="font-extrabold text-action tabular-nums">
              0:{resendSeconds.toString().padStart(2, "0")}
            </span>
          </p>
        ) : (
          // an outlined control once it is live, not a text link: it is the
          // only way out of a screen where the code never arrived
          <button
            id="otp-resend"
            type="button"
            className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 text-small font-semibold text-action transition-all hover:border-action hover:shadow-sm disabled:opacity-50"
            onClick={handleResend}
            disabled={resending}
          >
            <IoRefreshOutline className="size-4" />
            {resending ? "Resending\u2026" : "Resend OTP"}
          </button>
        )}
      </div>
    </AuthShell>
  );
}

export default function OtpPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <div className="size-8 animate-spin rounded-full border-2 border-border border-t-action" />
        </div>
      }
    >
      <OtpInner />
    </React.Suspense>
  );
}
