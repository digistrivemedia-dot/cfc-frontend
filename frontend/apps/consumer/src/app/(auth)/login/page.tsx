"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { IoArrowForwardOutline } from "react-icons/io5";
import { Button, FormField, Input, toast } from "@cfc/ui";
import { sendOtp } from "@cfc/mocks";
import { AuthScreen } from "@/components/auth-screen";
import { BrandMark } from "@/components/brand-mark";
import { useSession } from "@/lib/session";

/**
 * Consumer Screen 3 — Login, matching the mobile app's login screen exactly:
 * centred logo, "Welcomes You", one field, one button.
 */

function normalisePhone(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

/**
 * `80000 00000` - the way an Indian mobile number is read aloud and printed.
 *
 * Only the DISPLAY is grouped: state stays as raw digits, so `sendOtp` still
 * receives +91XXXXXXXXXX.
 */
function formatPhone(digits: string): string {
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export default function LoginPage() {
  const router = useRouter();
  const { signedIn } = useSession();

  // A customer who is already signed in has no business on a sign-in form.
  React.useEffect(() => {
    if (signedIn) router.replace("/");
  }, [signedIn, router]);

  const [phone, setPhone] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const digits = normalisePhone(phone);
  const isValid = digits.length === 10;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || loading) return;
    setLoading(true);
    try {
      await sendOtp(`+91${digits}`);
      router.push(`/otp?from=login&phone=${encodeURIComponent(digits)}`);
    } catch {
      toast.error("Couldn’t send OTP. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthScreen>
      <div className="mt-6 mb-8">
        <BrandMark size="medium" />
      </div>

      <h1 className="text-center text-display font-extrabold tracking-tight text-ink">
        Welcomes You
      </h1>
      <p className="mt-2 text-center text-body leading-relaxed text-ink-muted">
        Enter your mobile number to continue. We will send you a one-time
        password.
      </p>

      <form
        id="login-form"
        className="mt-8 space-y-6"
        onSubmit={handleSubmit}
        noValidate
      >
        <FormField label="Mobile number" required>
          <div className="relative">
            <span
              className="pointer-events-none absolute inset-y-px left-px flex items-center rounded-l-control border-r border-border bg-action-subtle px-3 text-body font-bold text-action"
              aria-hidden
            >
              +91
            </span>
            <Input
              id="login-phone"
              type="tel"
              inputMode="numeric"
              placeholder="98765 43210"
              value={formatPhone(digits)}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={11}
              autoComplete="tel-national"
              className="pl-16 text-body font-semibold tracking-wide"
              aria-label="Mobile number"
            />
          </div>
        </FormField>

        <Button
          id="login-send-otp"
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!isValid || loading}
        >
          {loading ? (
            "Sending OTP…"
          ) : (
            <>
              Send OTP
              <IoArrowForwardOutline className="size-5" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center">
        <button
          id="login-forgot-password"
          type="button"
          className="text-small font-semibold text-action underline-offset-2 hover:underline"
          onClick={() => router.push("/forgot-password")}
        >
          Trouble signing in?
        </button>
      </p>

      <p className="mt-8 text-center text-small text-ink-muted">
        New to CFC?{" "}
        <button
          id="login-go-register"
          type="button"
          className="font-bold text-action underline-offset-2 hover:underline"
          onClick={() => router.push("/register")}
        >
          Create an account
        </button>
      </p>
    </AuthScreen>
  );
}
