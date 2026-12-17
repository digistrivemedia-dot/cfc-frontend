"use client";

import * as React from "react";
import { ApiError } from "@cfc/types";
import { setProOnline } from "@cfc/mocks";
import { toast } from "@cfc/ui";

/**
 * Who is signed in, and whether they are accepting jobs.
 *
 * Two pieces of state, deliberately in one place, because they are coupled by a
 * rule from the agreement: **a pro goes offline the moment they accept a job,
 * and back online when they complete it** (`PLATFORM-FACTS.md` — "Auto
 * offline"). That is not a UI preference, it is dispatch behaviour: an online
 * pro is in the pool that gets alerted, and a pro on a job must not be.
 *
 * Nothing here is security. It is a stand-in for the real session so the
 * screens can be built and demonstrated; the backend swap replaces this file
 * and nothing else. `sessionStorage` rather than `localStorage` so closing the
 * tab ends the session — the same choice the consumer app made.
 */

const PRO_KEY = "cfc_pro_id";
const ONLINE_KEY = "cfc_pro_online";

/**
 * The pro this session is signed in as.
 *
 * `pro_0002` — approved AND not blocked, which are two separate flags in the
 * fixtures. `pro_0001` is approved but `blocked: true`, so choosing it made the
 * whole app look broken: `nextOffer` correctly refuses a blocked pro, so no job
 * alert ever arrived and the guard looked like a bug in the offer stream.
 *
 * The other fixture states are how their screens get demonstrated:
 *   `pro_0001` blocked        → the warnings screen (Pro 34)
 *   `pro_0010` pending KYC    → approval pending (Pro 9)
 *   `pro_0011` rejected       → the rejection path
 */
const DEFAULT_PRO_ID = "pro_0002";

export function signIn(proId: string): void {
  try {
    sessionStorage.setItem(PRO_KEY, proId);
  } catch {
    // Private mode. The session lasts the page's lifetime instead.
  }
}

/**
 * Does not clear the Zustand resource caches itself — `stores/reset-all.ts`
 * needs `currentProId` from this file (§3 of `ZUSTAND-MIGRATION-PLAN-PRO.md`),
 * so importing it back from here would be a circular import. Both call
 * sites (`settings/page.tsx`, `profile/page.tsx`) call `resetAllCaches()`
 * alongside this instead.
 */
export function signOut(): void {
  try {
    sessionStorage.removeItem(PRO_KEY);
    sessionStorage.removeItem(ONLINE_KEY);
  } catch {
    // Nothing to clear.
  }
}

export function currentProId(): string {
  try {
    return sessionStorage.getItem(PRO_KEY) ?? DEFAULT_PRO_ID;
  } catch {
    return DEFAULT_PRO_ID;
  }
}

/**
 * The online state, shared across every screen.
 *
 * A module-level store rather than React context because the value is written
 * from places that are not in the tree below a provider — accepting a job in a
 * full-screen dialog, completing one on the job screen. `useSyncExternalStore`
 * then gives every subscriber the same value with no prop drilling and no
 * stale render.
 */

let online: boolean | null = null;
const listeners = new Set<() => void>();

function read(): boolean {
  if (online !== null) return online;
  try {
    // Offline is the correct default. A pro who opens the app has not yet said
    // they are ready, and putting them in the dispatch pool without asking
    // means alerts for a job they cannot take — which costs them a penalty,
    // not just an annoyance.
    online = sessionStorage.getItem(ONLINE_KEY) === "1";
  } catch {
    online = false;
  }
  return online;
}

function write(next: boolean): void {
  if (read() === next) return;

  const previous = read();
  online = next;
  try {
    sessionStorage.setItem(ONLINE_KEY, next ? "1" : "0");
  } catch {
    // The value still holds in memory for this page.
  }
  for (const l of listeners) l();

  /**
   * Tells the server, from the one place every caller already goes through.
   *
   * This used to be local only, which with no backend was right and is now the
   * thing that matters most about it: **online state is dispatch behaviour, not
   * a UI preference.** An online pro is in the pool that gets alerted, so a
   * toggle that only moved a local flag would show a pro as available while the
   * server never offered them a single job — and they would conclude the
   * platform had no work.
   *
   * Optimistic, then reverted: the switch should move under the thumb rather
   * than after a round trip. Changing `write` rather than the twelve call sites
   * means `setOnline`, `goOnJob` and `finishJob` all became real at once.
   */
  void setProOnline(next).catch((err: unknown) => {
    online = previous;
    try {
      sessionStorage.setItem(ONLINE_KEY, previous ? "1" : "0");
    } catch {
      // In-memory revert still applies.
    }
    for (const l of listeners) l();

    // A pending or blocked pro is refused a 403 here, and that is worth
    // reading: it tells them why no work is arriving.
    toast.error(
      err instanceof ApiError
        ? err.message
        : "Could not update your availability. Check your connection.",
    );
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Corrects the local flag to match what the server actually has on record.
 *
 * `read()` above only ever consulted `sessionStorage`, defaulting to offline
 * for a session that had never toggled it in *this* browser tab — so a pro
 * who went online on mobile, then opened the web app fresh, saw "offline"
 * here regardless of their real dispatch-pool status. This is the other half
 * of the fix: called once per app load (`(app)/layout.tsx`) with whatever
 * `getMyProProfile()`'s `online` field reports, it's a pure local
 * correction — no `setProOnline` call, so it can never flip the *server's*
 * state, only this tab's picture of it.
 */
export function syncOnlineFromServer(serverOnline: boolean): void {
  if (read() === serverOnline) return;
  online = serverOnline;
  try {
    sessionStorage.setItem(ONLINE_KEY, serverOnline ? "1" : "0");
  } catch {
    // In-memory value still holds for this page.
  }
  for (const l of listeners) l();
}

/**
 * Read and set the online state.
 *
 * `setOnline` is the manual control (the GO ONLINE button, screens 10 and 11).
 * `goOnJob` and `finishJob` are the automatic transitions the agreement
 * mandates — named for the event rather than the resulting state, so a caller
 * cannot accidentally invert the rule.
 */
export function useOnlineState(): {
  online: boolean;
  setOnline: (next: boolean) => void;
  goOnJob: () => void;
  finishJob: () => void;
} {
  const value = React.useSyncExternalStore(
    subscribe,
    read,
    // Server render: always offline. The real value lives in sessionStorage,
    // which the server cannot see, so claiming "online" here would flash the
    // wrong state on every load.
    () => false,
  );

  return {
    online: value,
    setOnline: write,
    goOnJob: () => write(false),
    finishJob: () => write(true),
  };
}

/**
 * The registration draft, held across the OTP redirect.
 *
 * Pro 3 collects a name, services and an area, then sends an OTP and navigates
 * away — which loses React state. Before this, that data was simply **dropped**:
 * `registerPro` was never called from anywhere in the app, so a pro completed
 * the form and no record was created.
 *
 * `sessionStorage` rather than a query string: a name and a service list in a
 * URL ends up in browser history and in any proxy log between here and there,
 * for no benefit. Cleared as soon as the record is created.
 */

const DRAFT_KEY = "cfc_pro_registration";

export interface RegistrationDraft {
  name: string;
  phone: string;
  /** Catalogue service ids, never names. */
  serviceIds: string[];
  areas: string[];
}

export function saveRegistrationDraft(draft: RegistrationDraft): void {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Private mode. The OTP screen will find no draft and say so, rather than
    // registering someone with half their details.
  }
}

export function takeRegistrationDraft(): RegistrationDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    // Read and removed together: a draft left behind would re-register on a
    // back-navigation into the OTP screen.
    sessionStorage.removeItem(DRAFT_KEY);
    return JSON.parse(raw) as RegistrationDraft;
  } catch {
    return null;
  }
}
