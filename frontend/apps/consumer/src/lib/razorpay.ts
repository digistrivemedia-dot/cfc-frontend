"use client";

import { ACTION } from "@cfc/tokens";

/**
 * Razorpay Checkout for the web — the online leg of booking creation
 * (`book/[id]/page.tsx`). Mirrors `cfc-consumer-mobile`'s `openCheckout`
 * (`src/api/payments.ts`), which wraps `react-native-razorpay`; there is no
 * npm package for the web widget, so this is Razorpay's own documented
 * integration — a `<script>` that defines `window.Razorpay`, loaded once per
 * page the same way `google-maps.ts` loads the Maps SDK.
 */

interface RazorpayCheckoutResponse {
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  prefill?: { contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpayCheckoutResponse) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open(): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

let loader: Promise<void> | null = null;

function load(): Promise<void> {
  if (loader) return loader;

  loader = new Promise<void>((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("No window."));
      return;
    }
    if (window.Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Could not load the payment gateway. Check your connection."));
    document.body.appendChild(script);
  });

  return loader;
}

/** The customer closed Checkout without paying — not a real failure. */
export class RazorpayCancelled extends Error {}

export interface RazorpayOrder {
  orderId: string;
  razorpayOrderId: string;
  amountPaise: number;
  keyId: string;
}

/**
 * Opens Razorpay Checkout for one order and resolves with the fields the
 * backend's `/verify` endpoint needs. Rejects with `RazorpayCancelled` when
 * the customer dismisses the sheet, or with whatever Checkout itself throws
 * otherwise (never an `ApiError` — the caller's own request to `/verify` is
 * what can fail with one of those).
 */
export async function openRazorpayCheckout(
  order: RazorpayOrder,
  options: { description: string; contact?: string | undefined },
): Promise<{ paymentId: string; signature: string }> {
  await load();
  return new Promise((resolve, reject) => {
    const razorpay = new window.Razorpay!({
      key: order.keyId,
      order_id: order.razorpayOrderId,
      amount: order.amountPaise,
      currency: "INR",
      name: "City Family Care",
      description: options.description,
      ...(options.contact ? { prefill: { contact: options.contact } } : {}),
      theme: { color: ACTION },
      handler: (response) =>
        resolve({
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        }),
      modal: { ondismiss: () => reject(new RazorpayCancelled()) },
    });
    razorpay.open();
  });
}
