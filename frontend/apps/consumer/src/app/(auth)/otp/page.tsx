"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, OtpInput, toast } from "@cfc/ui";
import { verifyOtp, sendOtp } from "@cfc/mocks";
import { AuthScreen } from "@/components/auth-screen";
import { ScreenHeader } from "@/components/screen-header";
import { useSession } from "@/lib/session";

/**
 * Consumer Screen 5 — OTP Verification, matching the mobile app's OTP
 * screen: back-arrow header, 6-box code, resend timer, one button, a
 * "Wrong number? Change it" link. Shared across login, register, and
 * forgot-password flows. `useSearchParams` requires Suspense.
 */

const RESEND_SECONDS = 30;
const OTP_LENGTH = 6;

type OtpFrom = "login" | "register" | "forgot-password";

function isValidFrom(s: string | null): s is OtpFrom {
  return s === "login" || s === "register" || s === "forgot-password";
}

const FROM_BACK: Record<OtpFrom, string> = {
  login: "/login",
  register: "/register",
  "forgot-password": "/forgot-password",
};

function OtpInner() {
  const router = useRouter();
  const { signIn } = useSession();
  const params = useSearchParams();
  const rawFrom = params.get("from");
  const from: OtpFrom = isValidFrom(rawFrom) ? rawFrom : "login";
  const phone = params.get("phone") ?? "";
  const backHref = FROM_BACK[from];

  const [code, setCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [resendSeconds, setResendSeconds] = React.useState(RESEND_SECONDS);
  const [resending, setResending] = React.useState(false);

  const isComplete = code.length === OTP_LENGTH;

  React.useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = setInterval(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [resendSeconds]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isComplete || loading) return;
    setLoading(true);
    try {
      await verifyOtp(`+91${phone}`, code);
      try {
        localStorage.setItem("cfc_onboarding_seen", "true");
      } catch {
        /**/
      }

      // Every branch signs the customer in. There is no password on this
      // platform, so a verified number *is* the sign-in.
      signIn();
      if (from === "forgot-password") {
        toast.success("Verified — you're signed in.");
      }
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
      setCode("");
    } catch {
      toast.error("Couldn’t resend. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthScreen>
      <ScreenHeader title="Verify Number" backHref={backHref} />

      <p className="text-body leading-relaxed text-ink-muted">
        We have sent a {OTP_LENGTH}-digit code to{" "}
        <span className="font-bold text-ink">+91 {phone}</span>
      </p>

      <form
        id="otp-form"
        className="mt-8 space-y-6"
        onSubmit={handleSubmit}
        noValidate
      >
        <OtpInput
          label="Enter the 6-digit OTP"
          value={code}
          onChange={setCode}
          length={OTP_LENGTH}
          className="justify-between"
        />

        <p className="text-center">
          {resendSeconds > 0 ? (
            <span className="text-small text-ink-muted">
              Resend code in {resendSeconds}s
            </span>
          ) : (
            <button
              id="otp-resend"
              type="button"
              className="text-small font-semibold text-action underline-offset-2 hover:underline disabled:opacity-50"
              onClick={handleResend}
              disabled={resending}
            >
              {resending ? "Resending…" : "Resend code"}
            </button>
          )}
        </p>

        <Button
          id="otp-verify"
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!isComplete || loading}
        >
          {loading ? "Verifying…" : "Verify & Continue"}
        </Button>
      </form>

      <p className="mt-6 text-center text-small text-ink-muted">
        Wrong number?{" "}
        <button
          id="otp-change-number"
          type="button"
          className="font-bold text-action underline-offset-2 hover:underline"
          onClick={() => router.push(backHref)}
        >
          Change it
        </button>
      </p>
    </AuthScreen>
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
