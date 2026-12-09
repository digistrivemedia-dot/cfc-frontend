"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  IoArrowForwardOutline,
  IoInformationCircleOutline,
  IoLockClosedOutline,
} from "react-icons/io5";
import { Button, FormField, Input, toast } from "@cfc/ui";
import { sendOtp } from "@cfc/mocks";
import { AuthScreen } from "@/components/auth-screen";
import { ScreenHeader } from "@/components/screen-header";

/**
 * Consumer Screen 6 — Forgot Password / Number Change, matching the mobile
 * app's screen: back-arrow header, a lock-icon circle, headline, one field,
 * one button, a support notice card.
 */

function normalisePhone(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

function formatPhone(digits: string): string {
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export default function ForgotPasswordPage() {
  const router = useRouter();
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
      toast.success("OTP sent to +91 " + digits);
      router.push(
        `/otp?from=forgot-password&phone=${encodeURIComponent(digits)}`,
      );
    } catch {
      toast.error("Couldn’t send OTP. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthScreen>
      <ScreenHeader title="Account Recovery" backHref="/login" />

      <div className="mt-2 mb-6 flex justify-center">
        <span className="flex size-16 items-center justify-center rounded-pill bg-action-subtle text-action">
          <IoLockClosedOutline className="size-6" aria-hidden="true" />
        </span>
      </div>

      <h1 className="text-center text-display font-extrabold tracking-tight text-ink">
        Recover your account
      </h1>
      <p className="mt-2 text-center text-body leading-relaxed text-ink-muted">
        Enter your registered mobile number and we will send a one-time
        password to sign you back in.
      </p>

      <form
        id="forgot-password-form"
        className="mt-8 space-y-6"
        onSubmit={handleSubmit}
        noValidate
      >
        <FormField label="Registered mobile number" required>
          <div className="relative">
            <span
              className="pointer-events-none absolute inset-y-px left-px flex items-center rounded-l-control border-r border-border bg-action-subtle px-3 text-body font-bold text-action"
              aria-hidden
            >
              +91
            </span>
            <Input
              id="forgot-phone"
              type="tel"
              inputMode="numeric"
              placeholder="98765 43210"
              value={formatPhone(digits)}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={11}
              autoComplete="tel-national"
              className="pl-16 text-body font-semibold tracking-wide"
              aria-label="Registered mobile number"
            />
          </div>
        </FormField>

        <Button
          id="forgot-send-otp"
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

      <div className="mt-6 flex items-start gap-2 rounded-control bg-action-subtle p-4">
        <IoInformationCircleOutline className="size-5 shrink-0 text-action" aria-hidden="true" />
        <p className="text-small leading-relaxed text-ink-muted">
          Still cannot sign in? Call CFC support on 1800-XXX-4567 and we will
          help you recover the account.
        </p>
      </div>
    </AuthScreen>
  );
}
