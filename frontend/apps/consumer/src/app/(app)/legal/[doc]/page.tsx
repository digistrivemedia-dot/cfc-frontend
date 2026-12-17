"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { IoArrowBackOutline } from "react-icons/io5";
import { ErrorState, InlineAlert } from "@cfc/ui";

/**
 * Customer 44 — the legal documents.
 *
 * One route for three documents, because they share a shape: a title, a date,
 * and prose. `max-w-prose` is deliberate here and nowhere else in the app —
 * legal text is the one thing on this platform that is genuinely read rather
 * than scanned, and a 1280px line length makes it unreadable.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * `privacy` AND `terms` ARE REAL COPY, WRITTEN FROM WHAT THE APPS ACTUALLY DO.
 *
 * `privacy` is the Play Store listing's Privacy Policy URL for BOTH the
 * consumer and pro apps (the pro app has no legal route of its own), which is
 * why it speaks to both "customers" and "service professionals" throughout.
 * `terms` is also what the footer's "Safety" link points at — there is no
 * separate safety document; the conduct-and-safety clause lives inside terms
 * (see `site-footer.tsx`).
 *
 * Both were written against an audit of `cfc-backend`'s actual models, routes
 * and business logic (cancellation rules, warranty fields, pricing, both
 * mobile apps' permissions), not drafted in the abstract — Play's Data Safety
 * review cross-checks a policy against what the app really does, and a
 * mismatch is a rejection reason in itself. One fact genuinely isn't in the
 * code: the registered city/state for the governing-law clause. That's left
 * as a visible `[registered city, state]` placeholder rather than guessed
 * from test fixtures — fill it in once you have it.
 *
 * If a practice these describe changes (cancellation fees, a push provider,
 * the warranty default), these pages have to change with it.
 *
 * `refunds` is still a placeholder — it would restate and expand the same
 * cancellation ground `terms` already covers, in more detail than Play Store
 * needs, so it was left for whenever that level of detail is wanted.
 * ────────────────────────────────────────────────────────────────────────────
 */

interface LegalSection {
  heading: string;
  /** Omitted on a still-pending document, which renders its heading only. */
  paragraphs?: string[];
}

interface LegalDoc {
  title: string;
  /** Set only once a document has real content, not placeholder headings. */
  updated?: string;
  sections: LegalSection[];
}

const DOCS: Record<string, LegalDoc> = {
  terms: {
    title: "Terms of service",
    updated: "17 December 2026",
    sections: [
      {
        heading: "Who we are and what this service does",
        paragraphs: [
          "These terms govern your use of the CFC Consumer app and website, through which customers book verified home-service professionals, and the CFC Pro app, through which independent service professionals accept and complete those bookings — both operated by CityFamilyCare Services Pvt Ltd (“CFC”, “we”, “us”). Where something applies to only one of the two, it says so.",
          "CFC is a platform that connects customers with independent service professionals. The professional, not CFC, performs the service you book.",
        ],
      },
      {
        heading: "Your account",
        paragraphs: [
          "You sign in with your mobile number and a one-time code sent to it — there is no password to set or lose. You are responsible for keeping your account secure and for activity that happens under it.",
          "You agree to give accurate information, including the address and contact details needed to actually deliver a service.",
          "We can suspend or close an account that breaches these terms, is used fraudulently, or abuses the platform or another person using it.",
        ],
      },
      {
        heading: "Booking a service",
        paragraphs: [
          "When you book, you choose a service, a time slot and an address, and see the price before you confirm. For cash or wallet, the booking is placed once you confirm; for UPI or card, it is placed once your payment is confirmed by our payment processor.",
          "We match your booking with an available, verified professional. The time you booked is our best estimate of when a professional will arrive, not a fixed, guaranteed appointment.",
        ],
      },
      {
        heading: "Prices, fees and taxes",
        paragraphs: [
          "The price you see at booking is the full price you pay — there are no hidden fees or taxes added on top at checkout.",
          "Prices can change between one visit and the next as our catalogue is updated; what you agreed to at the time of a booking is what applies to that booking.",
        ],
      },
      {
        heading: "Quotations and extra work",
        paragraphs: [
          "Some jobs are priced after a professional inspects the work on site. In that case you are shown a quotation and must accept it before the professional proceeds — you are free to decline it instead.",
          "A professional may add a labelled extra charge during a job for work genuinely beyond what was booked. Every extra charge is itemised on your final bill, which you review before paying the amount due at completion.",
        ],
      },
      {
        heading: "The warranty",
        paragraphs: [
          "Most services carry a warranty period against defects in the work performed, shown on the service itself (typically 30 days unless stated otherwise). If something covered by the warranty needs attention, raise a ticket in the app and we will arrange a resolution.",
          "The warranty covers the professional's workmanship. It does not cover a part or material you supplied, normal wear, or damage caused afterwards that is unrelated to the work done.",
        ],
      },
      {
        heading: "Cancellation and rescheduling",
        paragraphs: [
          "You can cancel a booking from the app at any point before it starts. We do not currently charge a cancellation fee, and anything already paid is refunded in full to your original payment method or your CFC wallet. This reflects our practice today and may change as the platform grows — any change would apply to bookings made after it takes effect, not retroactively.",
          "Rescheduling moves your existing booking to a new time; it is not a new charge.",
        ],
      },
      {
        heading: "Conduct and safety",
        paragraphs: [
          "Every professional's identity is verified before they are allowed to accept a job.",
          "We expect customers and professionals to treat each other respectfully, and conduct that is abusive, unsafe or fraudulent on either side can lead to an account being suspended. Do not ask a professional to do anything illegal, unsafe, or outside the scope of what you booked.",
          "If something goes wrong on a job — on either side — raise a ticket in the app's support section and we will look into it.",
        ],
      },
      {
        heading: "Liability",
        paragraphs: [
          "CFC facilitates the booking and payment; the service itself is carried out by an independent professional, not a CFC employee. We vet every professional and stand behind the warranty described above, but to the extent permitted by law, CFC is not liable for indirect or consequential loss arising from a booking.",
          "Nothing in these terms limits any liability that cannot be limited under Indian law.",
        ],
      },
      {
        heading: "Governing law and disputes",
        paragraphs: [
          "These terms are governed by the laws of India. Any dispute is subject to the exclusive jurisdiction of the courts of [registered city, state], India.",
          "Before going to court, contact our support team in the app — most issues are resolved faster that way.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy policy",
    updated: "17 December 2026",
    sections: [
      {
        heading: "Who this policy covers",
        paragraphs: [
          "This policy explains how CityFamilyCare Services Pvt Ltd (“CFC”, “we”, “us”) collects, uses and shares personal information across the CFC Consumer app and website, used by customers to book home services, and the CFC Pro app, used by independent service professionals to accept and complete jobs. Where something applies to only one of the two, it says so.",
          "By creating an account or using either app, you agree to the collection and use of information as described here.",
        ],
      },
      {
        heading: "Information we collect",
        paragraphs: [
          "Account information: your name and mobile number, which is how you sign in — we use a one-time code sent to your phone rather than a password.",
          "Profile photo, if you choose to add one.",
          "Customer addresses: the service address you save — flat/street, landmark, city, pincode and a map pin, plus a contact name and number for that address if it differs from your account.",
          "Booking and payment history: what you booked, when, the price breakdown, and whether it was paid by cash, wallet, card or UPI.",
          "If you are a service professional: identity verification documents (Aadhaar, PAN and a selfie) collected once during onboarding to verify you are who you say you are, and bank account details (account holder name, account number, IFSC or UPI ID) so we can pay your earnings out. Your account number is encrypted and only its last four digits are ever shown back to you, including to our own support team.",
          "If you are a service professional: photos you take in the app — before/after job photos and photos attached to a quotation — and your location while you are online, covered in detail below.",
        ],
      },
      {
        heading: "Why we collect it",
        paragraphs: [
          "To create and secure your account, and to verify a professional's identity before they are allowed to accept jobs.",
          "To match a customer's booking with a professional, show each of you what the other needs to know to complete the job (name, address, phone number, job details), and to process payment.",
          "To pay professionals their earnings, and to show customers and professionals their own booking, payment and earnings history.",
          "To respond when you contact support.",
        ],
      },
      {
        heading: "Your location, and when we use it",
        paragraphs: [
          "Customer app: we do not read your device's location. You tell us your service address by typing it or placing a pin on a map; nothing is collected in the background.",
          "Pro app: while you are marked online, the app checks your location in the foreground only — never when the app is closed or in the background — about once a minute, so dispatch can offer you nearby jobs and a customer can see your professional's live position while en route. It is also used once, at the job site, to confirm you are at the right address before a job can be marked complete. The moment you go offline, this stops.",
        ],
      },
      {
        heading: "Photos and documents",
        paragraphs: [
          "The customer app does not use your camera or photo library.",
          "The pro app uses your camera or photo library for: a profile photo, your identity documents during onboarding, and before/after photos of completed work. These are stored privately and are never shown publicly — identity documents are visible only to CFC for verification.",
          "The pro app's camera library may ask for microphone permission as a side effect of how Android handles photo/video capture controls. CFC does not record, access or use audio at any point.",
        ],
      },
      {
        heading: "Who we share it with",
        paragraphs: [
          "Razorpay, our payment processor, to accept a customer's payment. Card and UPI details are entered directly into Razorpay's own secure payment page — CFC never receives or stores them, only the result (paid or not) and a reference id.",
          "RazorpayX, to pay out a professional's earnings to their bank account or UPI handle. Their bank details are shared with RazorpayX for this purpose only.",
          "A mapping/geocoding service, to turn an address you enter into a map location and show it on a map.",
          "The other party to a booking, strictly what is needed to complete it: a professional sees the customer's job address, contact name and phone number for an accepted job; a customer sees their assigned professional's name, photo and live location en route.",
          "Law enforcement or a regulator, only where we are required to by law.",
          "We do not sell your personal information, and we do not share it with advertisers or data brokers. We do not run analytics or advertising tracking inside either app.",
        ],
      },
      {
        heading: "Payment information",
        paragraphs: [
          "All card, UPI and netbanking payments are processed by Razorpay, which is PCI-DSS compliant. CFC's own servers never see or store a full card number, UPI PIN or netbanking credential — only whether a payment succeeded and Razorpay's own reference ids.",
          "A professional's bank account number is encrypted at rest and is used only to request a payout through RazorpayX.",
        ],
      },
      {
        heading: "How long we keep it",
        paragraphs: [
          "We keep your account and booking information for as long as your account is active, and afterwards for as long as we are required to for accounting, tax and dispute-resolution purposes.",
          "A professional's identity documents are kept only as long as needed for verification and legal record-keeping, and are never made public.",
        ],
      },
      {
        heading: "Your rights and how to exercise them",
        paragraphs: [
          "You can review and update most of your account information directly in the app. To request a copy of your data, a correction, or deletion of your account and personal data, email us at care@cityfamilycare.in from your registered phone number or the email on your account, or reach us through the in-app support chat.",
          "We will act on a verified request within a reasonable time. Some information — such as records of a completed, paid booking — may need to be retained even after a deletion request, where we are legally required to keep it.",
        ],
      },
      {
        heading: "Cookies and local storage",
        paragraphs: [
          "The website uses your browser's local/session storage to keep you signed in — not third-party advertising or tracking cookies.",
          "The mobile apps store your session securely on your device (in the platform's encrypted keychain, where available) so you are not asked to sign in every time you open the app.",
        ],
      },
      {
        heading: "Children",
        paragraphs: [
          "Neither app is directed at children, and both require an account to be created by someone able to book and pay for a home service. We do not knowingly collect personal information from children.",
        ],
      },
      {
        heading: "Changes to this policy",
        paragraphs: [
          "If we change what we collect or how we use it, we will update this page and change the date at the top. Continuing to use CFC after a change means you accept the update.",
        ],
      },
      {
        heading: "Contacting us about your data",
        paragraphs: [
          "CityFamilyCare Services Pvt Ltd — email care@cityfamilycare.in, or use Help inside either app.",
        ],
      },
    ],
  },
  refunds: {
    title: "Refund and cancellation",
    sections: [
      { heading: "Cancelling before a professional is assigned" },
      { heading: "Cancelling after a professional is on the way" },
      { heading: "Visit charges" },
      { heading: "Refunds on a declined quotation" },
      { heading: "How long a refund takes" },
      { heading: "Raising a dispute" },
    ],
  },
};

export default function LegalPage() {
  const params = useParams<{ doc: string }>();
  const doc = DOCS[params.doc];

  if (doc === undefined) {
    return (
      <div className="mx-auto max-w-prose px-4 py-12 md:px-6">
        <ErrorState
          title="Document not found"
          action={{ label: "Back to settings", onClick: () => history.back() }}
        />
      </div>
    );
  }

  const pending = doc.updated === undefined;

  return (
    /* `max-w-prose` in this preset is 320px - sized for empty-state copy, not
       for a document. Terms and a privacy policy set at that width run to a
       column of four or five words per line, which is unreadable at length.
       65ch is the measure long-form text is set at. */
    <div className="bg-canvas min-h-screen px-4 pb-20 pt-6 md:px-6">
      <div className="mx-auto max-w-detail">
      <Link
        href="/settings"
        className="inline-flex items-center gap-1 text-caption text-ink-muted hover:text-action"
      >
        <IoArrowBackOutline className="size-3" aria-hidden="true" />
        Settings
      </Link>

      <h1 className="mt-3 text-title font-bold text-ink">{doc.title}</h1>
      {doc.updated !== undefined && (
        <p className="mt-1 text-caption text-ink-faint">
          Last updated {doc.updated}
        </p>
      )}

      {pending && (
        <div className="mt-4">
          <InlineAlert tone="clock" title="Awaiting the final wording">
            This document is being prepared by City Family Care&apos;s legal
            advisers. The headings below are the structure it will follow.
          </InlineAlert>
        </div>
      )}

      {pending ? (
        <ol className="mt-4 space-y-3">
          {doc.sections.map((section, i) => (
            <li
              key={section.heading}
              className="rounded-card bg-surface shadow-sm p-4"
            >
              <p className="text-small font-medium text-ink">
                <span className="tabular mr-2 text-ink-faint">{i + 1}.</span>
                {section.heading}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-6 space-y-6">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-body font-bold text-ink">
                {section.heading}
              </h2>
              <div className="mt-2 space-y-2">
                {section.paragraphs?.map((p, i) => (
                  <p key={i} className="text-small text-ink-muted">
                    {p}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <p className="mt-6 text-caption text-ink-faint">
        Questions in the meantime? Our team is on the{" "}
        <Link href="/support" className="text-action underline">
          Help screen
        </Link>
        .
      </p>
      </div>
    </div>
  );
}
