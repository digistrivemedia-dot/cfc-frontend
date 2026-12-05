import type {
  MaterialRequestDetail,
  MaterialRequestStatus,
  MerchantCategory,
  MerchantCreateInput,
  MerchantDashboardSummary,
  MerchantListItem,
  MerchantProfile,
  MerchantProfilePatch,
  Page,
} from "@cfc/types";
import { ApiError } from "@cfc/types";
import {
  materialRequests,
  merchantCategories,
  merchantProfile,
} from "../fixtures/merchant";
import { applyScenario, latency } from "../control";
import { fetchJson, isLive, setToken } from "../http";

/**
 * Merchant api.
 *
 * The fixture path simulates **one signed-in shop** against the in-memory
 * fixture — it cannot simulate another shop racing for the same line, so the
 * "already taken" lines in the fixture are static dressing, not a live race.
 * The live path is where the concurrency actually happens, server-side, with
 * an atomic conditional update per line (`routes/merchant/requests.ts`).
 */

/** The OTP length. Six, matching the pro and customer flows. */
export const MERCHANT_OTP_LENGTH = 6;

/**
 * Sign-in only — there is no `registerMerchant`. A shop exists once an admin
 * adds it (`createMerchant`), and a number nobody added gets a clear refusal
 * from the server rather than a form to fill in.
 */
export async function sendMerchantOtp(
  phone: string,
): Promise<{ phone: string; resendAfterSeconds: number }> {
  if (isLive("sendMerchantOtp")) {
    return fetchJson("/merchant/auth/otp/send", { body: { phone } });
  }
  await latency();
  return applyScenario({ phone, resendAfterSeconds: 30 });
}

export async function verifyMerchantOtp(
  phone: string,
  code: string,
): Promise<{ token: string }> {
  if (isLive("verifyMerchantOtp")) {
    const result = await fetchJson<{ token: string }>("/merchant/auth/otp/verify", {
      body: { phone, code },
    });
    setToken(result.token, "session");
    return result;
  }
  await latency();
  if (code.length !== MERCHANT_OTP_LENGTH) {
    throw new ApiError(400, `Enter the ${MERCHANT_OTP_LENGTH}-digit code.`);
  }
  const token = `mock_merchant_token_${phone}_${Date.now()}`;
  setToken(token, "session");
  return applyScenario({ token });
}

const OPEN_STATUSES: MaterialRequestStatus[] = ["pending"];
const PREPARING_STATUSES: MaterialRequestStatus[] = ["accepted"];

export interface MaterialRequestQuery {
  status?: MaterialRequestStatus | "all" | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

export async function getMaterialRequests(
  query: MaterialRequestQuery = {},
): Promise<Page<MaterialRequestDetail>> {
  const { status = "all", page = 1, pageSize = 20 } = query;

  if (isLive("getMaterialRequests")) {
    return fetchJson<Page<MaterialRequestDetail>>("/merchant/requests", {
      query: { status },
    });
  }

  await latency();
  let rows = materialRequests;
  if (status !== "all") rows = rows.filter((r) => r.status === status);
  rows = [...rows].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));

  const total = rows.length;
  const start = (page - 1) * pageSize;
  const items = rows.slice(start, start + pageSize);

  return applyScenario<Page<MaterialRequestDetail>>(
    { items, total, page, pageSize, hasMore: start + pageSize < total },
    { items: [], total: 0, page: 1, pageSize, hasMore: false },
  );
}

export async function getMaterialRequest(
  id: string,
): Promise<MaterialRequestDetail> {
  if (isLive("getMaterialRequest")) {
    return fetchJson<MaterialRequestDetail>(`/merchant/requests/${id}`);
  }
  await latency();
  const found = materialRequests.find((r) => r.id === id);
  return applyScenario(
    found ??
      (() => {
        throw new ApiError(404, "Material request not found.");
      })(),
  );
}

export async function getMerchantDashboard(): Promise<MerchantDashboardSummary> {
  if (isLive("getMerchantDashboard")) {
    return fetchJson<MerchantDashboardSummary>("/merchant/requests/dashboard");
  }

  await latency();
  const count = (statuses: MaterialRequestStatus[]): number =>
    materialRequests.filter((r) => statuses.includes(r.status)).length;

  return applyScenario<MerchantDashboardSummary>(
    {
      pending: count(OPEN_STATUSES),
      preparing: count(PREPARING_STATUSES),
      ready: count(["ready"]),
      collectedToday: count(["collected"]),
    },
    { pending: 0, preparing: 0, ready: 0, collectedToday: 0 },
  );
}

export interface AcceptResult extends MaterialRequestDetail {
  /** Lines this claim actually won. */
  claimedLineIds: string[];
  /** Lines someone else claimed first, between loading the page and this call. */
  lostLineIds: string[];
}

/**
 * Claim one or more lines, each with the shop's own price per unit.
 *
 * A line already claimed by someone else when this reaches the server comes
 * back in `lostLineIds` rather than failing the whole call — the lines that
 * *did* claim should still go through.
 */
export async function acceptMaterialRequest(
  id: string,
  lineIds: string[],
  prices: Record<string, number>,
): Promise<AcceptResult> {
  if (isLive("acceptMaterialRequest")) {
    return fetchJson<AcceptResult>(`/merchant/requests/${id}/accept`, {
      body: { lineIds, prices },
    });
  }

  await latency();
  const row = materialRequests.find((r) => r.id === id);
  if (!row) throw new ApiError(404, "Material request not found.");

  const claimedLineIds: string[] = [];
  const lostLineIds: string[] = [];

  row.lines = row.lines.map((line) => {
    if (!lineIds.includes(line.id)) return line;
    if (line.claim !== "open") {
      lostLineIds.push(line.id);
      return line;
    }
    claimedLineIds.push(line.id);
    return { ...line, claim: "you" as const, merchantCostPaise: prices[line.id] ?? line.costPaise };
  });

  row.status = recomputeStatus(row.lines);

  return applyScenario({ ...row, claimedLineIds, lostLineIds });
}

/**
 * Counter-offer a different price on one open line, instead of claiming it
 * at the listed `costPaise`.
 *
 * Does not claim the line. It parks a proposal for the customer to approve or
 * decline — only that decides whether this shop ends up holding it. The line
 * stays open at the listed price in the meantime, so any shop (including this
 * one) can still just claim it outright, which wins and cancels this.
 */
export async function proposeMaterialRequestPrice(
  id: string,
  lineId: string,
  pricePaise: number,
): Promise<MaterialRequestDetail> {
  if (isLive("proposeMaterialRequestPrice")) {
    return fetchJson<MaterialRequestDetail>(
      `/merchant/requests/${id}/propose-price`,
      { body: { lineId, pricePaise } },
    );
  }

  await latency();
  const row = materialRequests.find((r) => r.id === id);
  if (!row) throw new ApiError(404, "Material request not found.");
  const line = row.lines.find((l) => l.id === lineId);
  if (!line) throw new ApiError(404, "Material request line not found.");
  if (line.claim !== "open" || (line.priceProposal ?? null) !== null) {
    throw new ApiError(
      409,
      "That item already has a price request pending, or has been claimed.",
    );
  }
  row.lines = row.lines.map((l) =>
    l.id === lineId ? { ...l, priceProposal: { pricePaise, mine: true } } : l,
  );
  return applyScenario(row);
}

export async function rejectMaterialRequest(
  id: string,
  reason = "",
): Promise<{ ok: true }> {
  if (isLive("rejectMaterialRequest")) {
    return fetchJson(`/merchant/requests/${id}/reject`, { body: { reason } });
  }

  await latency();
  const index = materialRequests.findIndex((r) => r.id === id);
  if (index === -1) throw new ApiError(404, "Material request not found.");
  // The fixture shop declines by dropping it from its own list outright —
  // there is nobody else's view of the fixture for it to keep existing in.
  materialRequests.splice(index, 1);
  return applyScenario({ ok: true });
}

export async function markMaterialRequestReady(
  id: string,
): Promise<MaterialRequestDetail> {
  if (isLive("markMaterialRequestReady")) {
    return fetchJson<MaterialRequestDetail>(`/merchant/requests/${id}/ready`);
  }

  await latency();
  const row = materialRequests.find((r) => r.id === id);
  if (!row) throw new ApiError(404, "Material request not found.");
  const now = new Date().toISOString();
  row.lines = row.lines.map((l) =>
    l.claim === "you" && l.readyAt === null ? { ...l, readyAt: now } : l,
  );
  row.status = recomputeStatus(row.lines);
  return applyScenario(row);
}

export async function markMaterialRequestCollected(
  id: string,
): Promise<MaterialRequestDetail> {
  if (isLive("markMaterialRequestCollected")) {
    return fetchJson<MaterialRequestDetail>(`/merchant/requests/${id}/collect`);
  }

  await latency();
  const row = materialRequests.find((r) => r.id === id);
  if (!row) throw new ApiError(404, "Material request not found.");
  const now = new Date().toISOString();
  row.lines = row.lines.map((l) =>
    l.claim === "you" && l.readyAt !== null && l.collectedAt === null
      ? { ...l, collectedAt: now }
      : l,
  );
  row.status = recomputeStatus(row.lines);
  return applyScenario(row);
}

function recomputeStatus(
  lines: MaterialRequestDetail["lines"],
): MaterialRequestStatus {
  const mine = lines.filter((l) => l.claim === "you");
  if (mine.length === 0) return "pending";
  if (mine.every((l) => l.collectedAt !== null)) return "collected";
  if (mine.every((l) => l.readyAt !== null)) return "ready";
  return "accepted";
}

export async function getMerchantProfile(): Promise<MerchantProfile> {
  if (isLive("getMerchantProfile")) {
    return fetchJson<MerchantProfile>("/merchant/profile");
  }
  await latency();
  return applyScenario(merchantProfile);
}

export async function updateMerchantProfile(
  patch: MerchantProfilePatch,
): Promise<MerchantProfile> {
  if (isLive("updateMerchantProfile")) {
    return fetchJson<MerchantProfile>("/merchant/profile", {
      method: "PATCH",
      body: patch,
    });
  }
  await latency();
  const { categoryIds, ...rest } = patch;
  Object.assign(merchantProfile, rest);
  if (categoryIds) {
    merchantProfile.categories = merchantCategories.filter((c) =>
      categoryIds.includes(c.id),
    );
  }
  return applyScenario(merchantProfile);
}

/**
 * The shop logo, shown on invoices. Always live — there is no file to store
 * in the fixture path, matching `uploadProfilePhoto` and `uploadDocument`.
 */
export async function uploadMerchantLogo(file: File): Promise<{ logoUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  return fetchJson<{ logoUrl: string }>("/merchant/profile/logo", {
    method: "POST",
    form,
  });
}

/** The shop's own payment QR code, uploaded as a plain image. */
export async function uploadMerchantQrCode(file: File): Promise<{ qrCodeUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  return fetchJson<{ qrCodeUrl: string }>("/merchant/profile/qr-code", {
    method: "POST",
    form,
  });
}

export async function getMerchantCategories(): Promise<MerchantCategory[]> {
  if (isLive("getMerchantCategories")) {
    return fetchJson<MerchantCategory[]>("/public/merchant-categories");
  }
  await latency();
  return applyScenario(merchantCategories, []);
}

/* -------------------------------------------------------------------------- */
/* Admin-side management                                                      */
/* -------------------------------------------------------------------------- */

/**
 * **Live-only**, all three. An admin creating a shop here only means anything
 * if the merchant app signing in against the same backend can find it — a
 * fixture "creation" would vanish into this app's own in-memory module and
 * never be reachable from the merchant app's process at all.
 */
export async function getMerchants(search?: string): Promise<MerchantListItem[]> {
  return fetchJson<MerchantListItem[]>("/admin/merchants", { query: { search } });
}

export async function createMerchant(
  input: MerchantCreateInput,
): Promise<MerchantListItem> {
  return fetchJson<MerchantListItem>("/admin/merchants", { body: input });
}

export async function setMerchantStatus(
  id: string,
  status: "approved" | "suspended",
): Promise<MerchantListItem> {
  return fetchJson<MerchantListItem>(`/admin/merchants/${id}`, {
    method: "PATCH",
    body: { status },
  });
}
