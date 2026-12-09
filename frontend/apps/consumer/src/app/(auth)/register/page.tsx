"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IoArrowForwardOutline } from "react-icons/io5";
import { Button, FormField, Input, toast } from "@cfc/ui";
import { sendOtp } from "@cfc/mocks";
import { AuthScreen } from "@/components/auth-screen";
import { ScreenHeader } from "@/components/screen-header";
import { useSession } from "@/lib/session";

/**
 * Consumer Screen 4 — Register, matching the mobile app's register screen:
 * back-arrow header (no logo), name + mobile + area, one button.
 */

function normalisePhone(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

function formatPhone(digits: string): string {
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export default function RegisterPage() {
  const router = useRouter();
  const { signedIn } = useSession();

  React.useEffect(() => {
    if (signedIn) router.replace("/");
  }, [signedIn, router]);

  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [area, setArea] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const digits = normalisePhone(phone);
  const isValid =
    name.trim().length >= 2 && digits.length === 10 && area.trim().length >= 2;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || loading) return;
    setLoading(true);
    try {
      sessionStorage.setItem("cfc_reg_name", name.trim());
      sessionStorage.setItem("cfc_reg_area", area.trim());
      await sendOtp(`+91${digits}`);
      router.push(`/otp?from=register&phone=${encodeURIComponent(digits)}`);
    } catch {
      toast.error("Couldn’t send OTP. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthScreen>
      <ScreenHeader title="Create Account" backHref="/login" />

      <p className="text-body leading-relaxed text-ink-muted">
        Tell us a little about you so we can match you with professionals
        nearby.
      </p>

      <form
        id="register-form"
        className="mt-8 space-y-6"
        onSubmit={handleSubmit}
        noValidate
      >
        <FormField label="Full name" required>
          <Input
            id="register-name"
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            autoCapitalize="words"
          />
        </FormField>

        <FormField label="Mobile number" required>
          <div className="relative">
            <span
              className="pointer-events-none absolute inset-y-px left-px flex items-center rounded-l-control border-r border-border bg-action-subtle px-3 text-body font-bold text-action"
              aria-hidden
            >
              +91
            </span>
            <Input
              id="register-phone"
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

        <FormField label="Area" required help="We use this to show services available near you.">
          <Input
            id="register-area"
            type="text"
            placeholder="e.g. Koramangala, Bengaluru"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            autoComplete="address-level3"
          />
        </FormField>

        <Button
          id="register-submit"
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
              Continue
              <IoArrowForwardOutline className="size-5" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-caption leading-relaxed text-ink-faint">
        By continuing you agree to the CFC{" "}
        <Link href="/legal/terms" className="font-semibold text-ink-muted underline-offset-2 hover:text-action hover:underline">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/legal/privacy" className="font-semibold text-ink-muted underline-offset-2 hover:text-action hover:underline">
          Privacy Policy
        </Link>
        .
      </p>

      <p className="mt-8 text-center text-small text-ink-muted">
        Already registered?{" "}
        <button
          id="register-go-login"
          type="button"
          className="font-bold text-action underline-offset-2 hover:underline"
          onClick={() => router.push("/login")}
        >
          Sign in
        </button>
      </p>
    </AuthScreen>
  );
}
