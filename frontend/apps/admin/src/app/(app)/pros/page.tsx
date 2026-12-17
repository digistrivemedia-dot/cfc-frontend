"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  IoBanOutline,
  IoCheckmarkOutline,
  IoChevronForwardOutline,
  IoCashOutline,
  IoClipboardOutline,
  IoDownloadOutline,
  IoDocumentTextOutline,
  IoExpandOutline,
  IoShieldOutline,
  IoShieldCheckmarkOutline,
  IoStarOutline,
  IoWarningOutline,
  IoPersonRemoveOutline,
  IoWalletOutline,
  IoCloseOutline,
} from "react-icons/io5";
import {
  SERVICE_NAMES,
  getPayoutQueue,
  approvePayouts,
  rejectPayout,
  getProWarnings,
  getPros,
  getWalletEntries,
  getProDocumentUrl,
  reviewProDocument,
  approveProKyc,
  rejectProKyc,
  issueWarning,
  getSettlementQueue,
  getUnsettledJobs,
  transferSettlement,
  sendPayoutTransfer,
  blockPro,
  unblockPro,
  adjustProWallet,
  type SettlementQueue,
  type UnsettledJobRow,
} from "@cfc/mocks";
import { usePayoutsResource } from "@/stores/payouts-store";
import { useKeyedEntry } from "@/stores/create-keyed-resource";
import { useProDetailResource } from "@/stores/pro-detail-store";
import {
  useApprovalsPendingProsResource,
  useApprovedProsResource,
  useDocumentsPendingProsResource,
  useProWarningsResource,
} from "@/stores/pros-list-store";
import { ApiError } from "@cfc/types";
import {
  DOCUMENT_TYPE_LABEL,
  PRO_APPROVAL_LABEL,
  PRO_APPROVAL_STATUSES,
  type DocumentType,
  type Payout,
  type ProApprovalStatus,
  type ProDetail,
  type ProDocument,
  type ProListItem,
  type ProSettlementQueueRow,
  type ProWarning,
  type WalletEntry,
} from "@cfc/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  DataTable,
  DetailCard,
  DetailList,
  DetailRow,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  Pagination,
  Combobox,
  DocumentStatusBadge,
  FilterBar,
  FilterSelect,
  InlineAlert,
  NoResultsState,
  PayoutStatusBadge,
  ProApprovalBadge,
  ProAvailabilityBadge,
  ProBlockedBadge,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Skeleton,
  StatCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
  formatCurrency,
  formatDate,
  formatSchedule,
  initials,
  toast,
  type CardLayout,
  type Column,
} from "@cfc/ui";
import { GeoFilter, useGeoFilter } from "@/components/geo-filter";
import { PrintButton, PrintHeader } from "@/components/printable";
import { matchesGeo } from "@/lib/geography";

/**
 * Admin 11–18 — Pro Management.
 *
 * Nav restructure (approved plan, corrected during build after re-reading
 * every screen's actual content): one sidebar item, six tabs.
 *
 *  - All Pros (11)    — the master directory. Row click opens Pro Detail (12)
 *                       as a side panel, its own Profile/Documents/Earnings/
 *                       Warnings tabs scoped to that one pro, Block/Unblock (15)
 *                       as the panel's header action.
 *  - Approvals (13)   — pending registrations, approve or reject with remarks.
 *  - Documents (14)   — cross-pro batch document review. NOT a per-pro
 *                       drill-in: every pending pro's documents reviewed
 *                       together, the same shape as Wallet/Payouts/Warnings.
 *  - Wallet (16)      — cross-pro balance ledger with manual adjustment.
 *  - Payouts (18)     — pending payout approval queue.
 *  - Warnings (17)    — discipline record across all pros, issue new warning.
 *
 * Admin 15 (Block/Unblock) has no tab of its own — it's the action inside
 * Pro Detail's panel, plus a "Blocked" filter is reachable from All Pros.
 */

const PAGE_SIZE = 20;
const TAB_PARAM = "tab";
type ProsTab =
  | "all"
  | "approvals"
  | "documents"
  | "settlements"
  | "wallet"
  | "payouts"
  | "warnings";

function ProManagementInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openId = searchParams.get("id");
  // A separate param, because a wallet and a profile answer different
  // questions about the same person and one panel should not have to guess.
  const walletId = searchParams.get("wallet");
  const tab = (searchParams.get(TAB_PARAM) as ProsTab | null) ?? "all";

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, next);
    params.delete("id");
    params.delete("wallet");
    router.push(`/pros?${params.toString()}`, { scroll: false });
  };

  const openDetail = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", id);
    router.push(`/pros?${params.toString()}`, { scroll: false });
  };
  const closeDetail = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("id");
    router.push(`/pros?${params.toString()}`, { scroll: false });
  };

  const openWallet = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("wallet", id);
    router.push(`/pros?${params.toString()}`, { scroll: false });
  };
  const closeWallet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("wallet");
    router.push(`/pros?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Pro management" description="Every service professional on the platform." />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All pros</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="settlements">Settlements</TabsTrigger>
          <TabsTrigger value="wallet">Wallet</TabsTrigger>
          <TabsTrigger value="payouts">Payouts</TabsTrigger>
          <TabsTrigger value="warnings">Warnings</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <AllProsTab onOpenDetail={openDetail} />
        </TabsContent>
        <TabsContent value="approvals">
          <ApprovalsTab />
        </TabsContent>
        <TabsContent value="documents">
          <DocumentsTab />
        </TabsContent>
        <TabsContent value="settlements">
          <SettlementsTab onOpenWallet={openWallet} />
        </TabsContent>
        <TabsContent value="wallet">
          <WalletTab onOpenWallet={openWallet} />
        </TabsContent>
        <TabsContent value="payouts">
          <PayoutsTab onOpenDetail={openDetail} />
        </TabsContent>
        <TabsContent value="warnings">
          <WarningsTab onOpenDetail={openDetail} />
        </TabsContent>
      </Tabs>

      <Sheet open={openId !== null} onOpenChange={(open) => { if (!open) closeDetail(); }}>
        <SheetContent>
          {openId && <ProDetailPanel id={openId} />}
        </SheetContent>
      </Sheet>

      <Sheet
        open={walletId !== null}
        onOpenChange={(open) => {
          if (!open) closeWallet();
        }}
      >
        <SheetContent>
          {walletId && <WalletDetailPanel proId={walletId} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * Admin 11 — All pros.
 *
 * Inventory: "Paginated table with online/offline status live. Search, filter by
 * service/area/status."
 *
 * A pro directory is not a list of people, it is a dispatch tool. An operator
 * opens it to answer one of two questions — who can take this job right now, or
 * why is this pro underperforming — so availability and standing lead, and the
 * filters are the ones those questions need.
 *
 * The row leads with a status dot rather than a badge column: at twenty rows,
 * "who is online" should be answerable by scanning the left edge, not by
 * reading a column of pills.
 */
function AllProsTab({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const [search, setSearch] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [approval, setApproval] = React.useState<ProApprovalStatus | null>(null);
  const [online, setOnline] = React.useState<string | null>(null);
  // State / city / area as one selection - see `components/geo-filter.tsx`.
  const { geo, setGeo, activeCount: geoCount, clear: clearGeo } = useGeoFilter();
  const [service, setService] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(PAGE_SIZE);

  const [data, setData] = React.useState<{
    items: ProListItem[];
    total: number;
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  React.useEffect(() => setPage(1), [debounced, approval, online, geo, service]);

  const load = React.useCallback(() => {
    setLoading(true);
    setError(null);
    getPros({
      search: debounced || undefined,
      approvalStatus: approval ?? "all",
      online: (online as "online" | "offline" | null) ?? "all",
      page,
      pageSize,
    })
      .then(setData)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Could not load."),
      )
      .finally(() => setLoading(false));
  }, [debounced, approval, online, page, pageSize]);

  React.useEffect(() => load(), [load]);

  // Area and service are not server filters in the mock query, so both are
  // applied here. When the backend adds them these move into the request like
  // the others.
  const rows = React.useMemo(() => {
    let items = data?.items ?? [];
    items = items.filter((p) => matchesGeo(p.area, geo));
    if (service) items = items.filter((p) => p.services.includes(service));
    return items;
  }, [data, geo, service]);

  const activeFilters =
    (approval ? 1 : 0) + (online ? 1 : 0) + geoCount + (service ? 1 : 0);
  const anyFilter = activeFilters > 0 || debounced !== "";

  const clearAll = () => {
    setSearch("");
    setApproval(null);
    setOnline(null);
    clearGeo();
    setService(null);
  };

  const onlineNow = (data?.items ?? []).filter((p) => p.online).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="On the platform"
          value={data?.total ?? 0}
          loading={loading}
          hint="approved and pending"
        />
        <StatCard
          label="Online right now"
          value={onlineNow}
          loading={loading}
          hint="available to accept jobs"
        />
        <StatCard
          label="Awaiting KYC"
          value={
            (data?.items ?? []).filter((p) => p.approvalStatus === "pending")
              .length
          }
          loading={loading}
          hint="cannot accept jobs yet"
        />
        <StatCard
          label="Blocked"
          value={(data?.items ?? []).filter((p) => p.blocked).length}
          loading={loading}
          hint="access revoked"
        />
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by name, phone or Pro ID"
          searchLabel="Search pros"
          activeCount={activeFilters}
          onClearAll={clearAll}
          resultLabel={
            !loading && data ? `${rows.length} of ${data.total}` : undefined
          }
          actions={<PrintButton disabled={loading || rows.length === 0} />}
        >
          <FilterSelect
            label="Availability"
            value={online}
            onChange={setOnline}
            allLabel="Any"
            options={[
              { value: "online", label: "Online" },
              { value: "offline", label: "Offline" },
            ]}
          />
          <FilterSelect
            label="Approval"
            value={approval}
            onChange={(v) => setApproval(v as ProApprovalStatus | null)}
            allLabel="Any"
            options={PRO_APPROVAL_STATUSES.map((s) => ({
              value: s,
              label: PRO_APPROVAL_LABEL[s],
            }))}
          />
          <FilterSelect
            label="Service"
            value={service}
            onChange={setService}
            allLabel="All services"
            options={SERVICE_NAMES.map((n) => ({ value: n, label: n }))}
          />
          {/* State narrows City, City narrows Area; changing a parent clears
              its children. Replaces the single Area dropdown. */}
          <GeoFilter value={geo} onChange={setGeo} />
        </FilterBar>

        <PrintHeader title="Pros" geo={geo} rowCount={rows.length} />

        {error ? (
          <ErrorState
            icon={<IoWarningOutline />}
            title="The pros could not load"
            description="The connection may have dropped. Try again."
            action={{ label: "Try again", onClick: load }}
          />
        ) : loading ? (
          <ProListSkeleton />
        ) : rows.length === 0 ? (
          anyFilter ? (
            <NoResultsState onClearFilters={clearAll} />
          ) : (
            <EmptyState
              icon={<IoPersonRemoveOutline />}
              title="No pros yet"
              description="Pros appear here as soon as they register from the Pro app."
            />
          )
        ) : (
          <ul className="divide-y divide-border-soft">
            {rows.map((p) => (
              <ProRow key={p.id} pro={p} onOpen={() => onOpenDetail(p.id)} />
            ))}
          </ul>
        )}

        {!loading && !error && data && data.total > pageSize && (
          <Pagination
            page={page}
            pageSize={pageSize}
            total={data.total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            className="border-t border-border"
          />
        )}
      </div>
    </div>
  );
}

/**
 * One pro.
 *
 * Availability is a dot on the avatar rather than a column, so the left edge of
 * the list answers "who is free" in one pass. Everything that would stop a
 * dispatch — blocked, awaiting KYC, carrying warnings — is a badge beside the
 * name, because those are exceptions and exceptions belong where the eye
 * already is.
 */
function ProRow({ pro, onOpen }: { pro: ProListItem; onOpen: () => void }) {
  // A blocked pro cannot be online whatever the flag says, and showing "Online"
  // beside "Blocked" reads as a contradiction to anyone dispatching.
  const available = pro.online && !pro.blocked;

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 p-4 text-left transition-colors duration-fast hover:bg-canvas"
      >
        <Avatar className="size-avatar shrink-0">
          <AvatarFallback>{initials(pro.name)}</AvatarFallback>
        </Avatar>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-small font-medium text-ink">{pro.name}</span>
            {pro.blocked && <ProBlockedBadge />}
            {pro.approvalStatus === "pending" && (
              <Badge tone="clock" dot>
                Awaiting KYC
              </Badge>
            )}
          </span>
          <span className="mt-px block truncate text-caption text-ink-muted">
            {pro.services.join(", ")} · {pro.area}
            {/* Rating, jobs and pending payout are a right-hand column that is
                not rendered below `sm`. They ride along here rather than
                disappearing: an admin on a phone is judging the same pro on
                the same facts as one at a desk. */}
            <span className="sm:hidden">
              {" · "}
              {pro.rating > 0 ? `${pro.rating.toFixed(1)}★` : "New"}
              {" · "}
              {pro.jobsCompleted} jobs
              {pro.pendingPayoutPaise > 0 && (
                <>
                  {" · "}
                  <span className="font-medium text-ink">
                    {formatCurrency(pro.pendingPayoutPaise)} due
                  </span>
                </>
              )}
            </span>
          </span>
          <span className="mt-2 block sm:hidden">
            <ProAvailabilityBadge online={available} />
          </span>
        </span>

        {/* Availability as its own column. The inventory asks for live
            online/offline status, and a 12px dot tucked under an avatar does
            not answer "who can take this job" across twenty rows — a labelled
            pill in a fixed column does, because the eye reads down one line
            rather than hunting corner to corner. */}
        <span className="hidden w-line-xs shrink-0 sm:block">
          <ProAvailabilityBadge online={available} />
        </span>

        <span className="hidden items-center gap-6 sm:flex">
          <span className="text-right">
            <span className="tabular flex items-center gap-1 text-small text-ink">
              {pro.rating > 0 ? (
                <>
                  <IoStarOutline className="size-3 fill-star text-star" aria-hidden="true" />
                  {pro.rating.toFixed(1)}
                </>
              ) : (
                <span className="text-ink-faint">New</span>
              )}
            </span>
            <span className="tabular block text-caption text-ink-muted">
              {pro.jobsCompleted} jobs
            </span>
          </span>

          <span className="w-amount text-right">
            <span className="tabular block text-small font-medium text-ink">
              {formatCurrency(pro.pendingPayoutPaise)}
            </span>
            <span className="block text-caption text-ink-muted">pending</span>
          </span>
        </span>

        <IoChevronForwardOutline
          className="size-4 shrink-0 text-ink-faint"
          aria-hidden="true"
        />
      </button>
    </li>
  );
}

function ProListSkeleton() {
  return (
    <div className="divide-y divide-border-soft">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-4">
          <Skeleton className="size-avatar rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-line-lg" />
            <Skeleton className="h-3 w-full max-w-line-2xl" />
          </div>
          <Skeleton className="h-8 w-line-xs" />
        </div>
      ))}
    </div>
  );
}







/**
 * Admin 13 — Pro approval / rejection.
 *
 * Inventory: "Review KYC documents, Aadhaar/PAN, approve or reject with
 * remarks."
 *
 * A registration is not approved by looking at a name. The reviewer needs the
 * four documents in front of them, so the card carries them inline rather than
 * making anyone open a second screen to see what they are deciding on — and the
 * approve button stays disabled until every one has been verified, because
 * approving a pro whose PAN was never checked is the whole failure this screen
 * exists to prevent.
 */
function ApprovalsTab() {
  const { data: pending, status, ensure, set: setPending } = useApprovalsPendingProsResource();
  const error = status === "error" ? "Could not load." : null;

  const load = React.useCallback(() => {
    void ensure().then(() => {
      const items = useApprovalsPendingProsResource.getState().data ?? [];
      return Promise.all(
        items.map((p) => useProDetailResource.getState().ensure(p.id)),
      );
    });
  }, [ensure]);

  React.useEffect(() => load(), [load]);

  /**
   * Admin 13 — approve or reject the registration.
   *
   * Previously this filtered the row out of local state and showed a toast. The
   * pro was still pending in every other session and still receiving no work,
   * and the operator had no way to tell.
   *
   * The row is removed only **after** the server confirms. An optimistic
   * removal here would be the same lie in a shorter window: a failed approval
   * would leave a pro invisible in the queue until someone reloaded.
   */
  const decide = (
    p: ProListItem,
    outcome: "approved" | "rejected",
    remark: string,
  ) => {
    const call =
      outcome === "approved"
        ? approveProKyc(p.id)
        : rejectProKyc(p.id, remark);

    void call
      .then(() => {
        const current = useApprovalsPendingProsResource.getState().data;
        if (current) setPending(current.filter((x) => x.id !== p.id));
        // `DocumentsTab` queries the same "pending" approval status — this
        // pro just left it too, and its own cache has no way to know.
        useDocumentsPendingProsResource.getState().invalidate();
        // `approvalStatus` lives on the same `ProDetail` the keyed cache
        // holds — invalidate so `WalletDetailPanel`/`ProDetailPanel` don't
        // keep showing this pro as pending after the decision.
        useProDetailResource.getState().invalidate(p.id);
        toast.success(
          outcome === "approved"
            ? `${p.name} approved — they can go online now`
            : `${p.name} rejected — they can resubmit their documents`,
        );
      })
      .catch((err: unknown) => {
        // The server refuses an approval with unverified documents, no bank
        // details or no conduct acceptance, and names which. That message is
        // the useful one.
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Could not record that decision.",
        );
      });
  };

  /**
   * Admin 14 — verify one document.
   *
   * A rejection needs a reason, so one is required here rather than left
   * optional: `PRO-OPEN-ITEMS.md` 4.7 records what happens when status and
   * reason drift apart — documents rejected with no reason, and documents
   * approved while still carrying one. The pro reading either has no idea what
   * to do next.
   */
  const setDocStatus = (
    proId: string,
    docType: DocumentType,
    status: "approved" | "rejected",
    reason?: string,
  ) => {
    const previous = useProDetailResource.getState().entries[proId]?.data;
    if (!previous) return;

    // Optimistic: an operator checking four documents in a row should not wait
    // on a round trip between each.
    useProDetailResource.getState().set(proId, {
      ...previous,
      documents: previous.documents.map((doc) =>
        doc.type === docType
          ? {
              ...doc,
              status,
              // Cleared on approval, so an approved document never shows a
              // stale reason beside it.
              ...(status === "rejected"
                ? { rejectionReason: reason }
                : { rejectionReason: undefined }),
            }
          : doc,
      ),
    });

    void reviewProDocument(proId, docType, status, reason).catch(
      (err: unknown) => {
        useProDetailResource.getState().set(proId, previous);
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Could not record that document review.",
        );
      },
    );
  };

  if (error) {
    return (
      <div className="rounded-card border border-border bg-surface">
        <ErrorState
          icon={<IoWarningOutline />}
          title="The approval queue could not load"
          action={{ label: "Try again", onClick: load }}
        />
      </div>
    );
  }

  if (!pending) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 2 }, (_, i) => (
          <Skeleton key={i} className="h-block-md rounded-card" />
        ))}
      </div>
    );
  }

  if (pending.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface">
        <EmptyState
          icon={<IoClipboardOutline />}
          title="Nobody waiting for approval"
          description="New pro registrations land here for KYC review as soon as they finish signing up."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-small text-ink-muted">
        {pending.length} registration{pending.length === 1 ? "" : "s"} waiting.
        A pro cannot accept jobs until every document is verified.
      </p>

      {pending.map((p) => (
        <ApprovalCard
          key={p.id}
          pro={p}
          onDoc={setDocStatus}
          onDecide={decide}
        />
      ))}
    </div>
  );
}

function ApprovalCard({
  pro,
  onDoc,
  onDecide,
}: {
  pro: ProListItem;
  onDoc: (
    proId: string,
    docType: DocumentType,
    status: "approved" | "rejected",
    reason?: string,
  ) => void;
  onDecide: (
    p: ProListItem,
    outcome: "approved" | "rejected",
    remark: string,
  ) => void;
}) {
  // One remarks field serves both a document rejection and a registration
  // rejection, which is what the screen was built with. Either way the server
  // requires a reason, so the field is not optional in practice — it is the
  // thing the pro reads to know what to fix.
  const [remark, setRemark] = React.useState("");

  const { data: detail } = useKeyedEntry(useProDetailResource, pro.id);
  const docs = detail?.documents ?? [];
  const verified = docs.filter((d) => d.status === "approved").length;
  const rejected = docs.filter((d) => d.status === "rejected");
  const allChecked = docs.length > 0 && verified === docs.length;

  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
      <header className="flex flex-wrap items-center gap-3 border-b border-border p-4">
        <Avatar className="size-avatar shrink-0">
          <AvatarFallback>{initials(pro.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-small font-medium text-ink">{pro.name}</p>
          <p className="truncate text-caption text-ink-muted">
            {pro.services.join(", ")} · {pro.area} · Applied{" "}
            {formatDate(pro.joinedAt)}
          </p>
        </div>
        <Badge tone={allChecked ? "neutral" : "clock"} dot={allChecked}>
          {detail ? `${verified} of ${docs.length} verified` : "Loading"}
        </Badge>
      </header>

      {!detail ? (
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="aspect-video rounded-control" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            {docs.map((doc) => (
              <DocumentTile
                key={doc.type}
                proId={pro.id}
                proName={pro.name}
                doc={doc}
                onApprove={() => onDoc(pro.id, doc.type, "approved")}
                onReject={() => {
                  // Refused client-side as well as server-side: a rejection
                  // with no reason is one the pro cannot act on.
                  if (remark.trim() === "") {
                    toast.error(
                      "Add a remark saying what is wrong with that document.",
                    );
                    return;
                  }
                  onDoc(pro.id, doc.type, "rejected", remark.trim());
                }}
              />
            ))}
          </div>

          {rejected.length > 0 && (
            <div className="px-4 pb-4">
              <InlineAlert
                tone="critical"
                title={`${rejected.length} document${rejected.length === 1 ? "" : "s"} rejected`}
              >
                Reject the registration so they can reupload, or clear the
                rejection if it was a mistake.
              </InlineAlert>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-border p-4">
            <Input
              inputSize="sm"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Remarks — required to reject"
              aria-label={`Remarks for ${pro.name}`}
              className="min-w-search flex-1"
            />
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={remark.trim() === ""}
                onClick={() => onDecide(pro, "rejected", remark.trim())}
              >
                <IoCloseOutline className="text-critical" />
                Reject
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!allChecked}
                onClick={() => onDecide(pro, "approved", remark.trim())}
              >
                <IoCheckmarkOutline />
                Approve pro
              </Button>
            </div>
          </div>

          {!allChecked && (
            <p className="border-t border-border-soft px-4 py-2 text-caption text-ink-muted">
              Verify every document before approving.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The document itself: thumbnail, and the viewer behind it.
 *
 * Inventory: "Document viewer, approve per document type."
 *
 * **Shared by the review tiles and the read-only detail slider**, because both
 * have to show the same scan and the fetch is the fiddly part — the file sits
 * behind an authenticated route, so it is fetched with the token and shown from
 * a blob URL, revoked on unmount or every document opened stays in memory for
 * the life of the tab.
 *
 * Both places independently grew a `FileText` icon in a grey box that fetched
 * nothing — a reviewer asked to verify an Aadhaar they could not see, and
 * "Verify" meaning "confirm a filename". The comment on `ApprovalsTab` had it
 * right all along: *"A registration is not approved by looking at a name."*
 * Fixing it in one place and not the other is how the second one survived, so
 * now there is only one.
 *
 * Carries no approve/reject controls. `DocumentTile` adds those; the slider is
 * a record, not a queue.
 */
function DocumentPreview({
  proId,
  proName,
  doc,
}: {
  proId: string;
  proName: string;
  doc: ProDocument;
}) {
  // An empty `imageUrl` means never uploaded. That is **not** the same as
  // awaiting review, and showing both as "pending" would leave an operator
  // waiting on a document the pro has not sent.
  const uploaded = doc.imageUrl !== "";

  const [src, setSrc] = React.useState<string | null>(null);
  const [contentType, setContentType] = React.useState("");
  const [failed, setFailed] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!uploaded) return;
    let url: string | null = null;
    let cancelled = false;

    void getProDocumentUrl(proId, doc.type)
      .then((file) => {
        if (cancelled) {
          URL.revokeObjectURL(file.url);
          return;
        }
        url = file.url;
        setSrc(file.url);
        setContentType(file.contentType);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [proId, doc.type, uploaded]);

  const isPdf = contentType.includes("pdf");

  return (
    <>
      <div
        className={cn(
          "relative flex aspect-video items-center justify-center overflow-hidden rounded-control border",
          doc.status === "approved"
            ? "border-live bg-live-subtle text-live-ink"
            : doc.status === "rejected"
              ? "border-critical bg-critical-subtle text-critical-ink"
              : "border-border bg-canvas text-ink-faint",
        )}
      >
        {src ? (
          <>
            {/* Opens the viewer, not a raw blob tab. A blob: URL in the address
                bar is an opaque uuid with no filename, no document label and no
                way back — and nothing there says whose Aadhaar it is. */}
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="group size-full cursor-zoom-in"
              aria-label={`View ${DOCUMENT_TYPE_LABEL[doc.type]} full size`}
            >
              {isPdf ? (
                <span className="flex size-full flex-col items-center justify-center gap-1 text-ink-muted">
                  <IoDocumentTextOutline className="size-6" aria-hidden="true" />
                  <span className="text-caption">PDF</span>
                </span>
              ) : (
                <img
                  src={src}
                  alt={`${DOCUMENT_TYPE_LABEL[doc.type]} scan`}
                  className="size-full object-cover"
                />
              )}
              <span
                className={cn(
                  "absolute inset-0 flex items-center justify-center",
                  "bg-scrim opacity-0 transition-opacity duration-fast",
                  "group-hover:opacity-100 group-focus-visible:opacity-100",
                )}
                aria-hidden="true"
              >
                <IoExpandOutline className="size-5 text-white" />
              </span>
            </button>
            {doc.status === "approved" && (
              <span className="absolute right-1 top-1 rounded-full bg-live p-1 text-white">
                <IoCheckmarkOutline className="size-3" aria-hidden="true" />
              </span>
            )}
            {doc.status === "rejected" && (
              <span className="absolute right-1 top-1 rounded-full bg-critical p-1 text-white">
                <IoCloseOutline className="size-3" aria-hidden="true" />
              </span>
            )}
          </>
        ) : (
          <span className="flex flex-col items-center gap-1 text-center">
            <IoDocumentTextOutline className="size-6" aria-hidden="true" />
            <span className="text-caption">
              {!uploaded
                ? "Not uploaded"
                : failed
                  ? "Could not load"
                  : "Loading…"}
            </span>
          </span>
        )}
      </div>

      {src && (
        <DocumentViewer
          open={open}
          onOpenChange={setOpen}
          src={src}
          isPdf={isPdf}
          contentType={contentType}
          doc={doc}
          proName={proName}
        />
      )}
    </>
  );
}

/**
 * Admin 14 — one document, reviewed on its own.
 *
 * The preview plus the verdict. Each document is decided separately because
 * they fail separately: a blurred Aadhaar and a valid PAN are two different
 * conversations with the pro. Once decided the tile keeps an Undo rather than
 * losing the controls entirely — a mis-tap on someone's KYC should not be
 * permanent.
 */
function DocumentTile({
  proId,
  proName,
  doc,
  onApprove,
  onReject,
}: {
  proId: string;
  proName: string;
  doc: ProDocument;
  onApprove: () => void;
  onReject: () => void;
}) {
  const uploaded = doc.imageUrl !== "";

  return (
    <div className="space-y-2">
      <DocumentPreview proId={proId} proName={proName} doc={doc} />

      <p className="text-caption font-medium text-ink">
        {DOCUMENT_TYPE_LABEL[doc.type]}
      </p>

      {/* Nothing to verify until the pro has sent it. */}
      {uploaded && doc.status === "pending" ? (
        <div className="flex gap-1">
          <Button
            variant="secondary"
            size="sm"
            className="flex-1"
            aria-label={`Reject ${DOCUMENT_TYPE_LABEL[doc.type]}`}
            onClick={onReject}
          >
            <IoCloseOutline className="text-critical" />
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="flex-1"
            aria-label={`Verify ${DOCUMENT_TYPE_LABEL[doc.type]}`}
            onClick={onApprove}
          >
            <IoCheckmarkOutline />
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <DocumentStatusBadge status={doc.status} />
          {uploaded && (
            <button
              type="button"
              onClick={doc.status === "approved" ? onReject : onApprove}
              className="rounded-pill text-caption text-action hover:underline"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A KYC document, full size, in the app.
 *
 * Replaces `<a target="_blank">` on the blob URL. That opened a tab whose
 * address bar read `blob:http://localhost:3002/babc0061-…` — an opaque uuid
 * with no filename, no indication of which document it was or whose, and no
 * way back except closing the tab. An operator working through four documents
 * for each of several pros accumulated a row of identical nameless tabs.
 *
 * So the document is shown here instead, labelled with the pro's name and its
 * own review state, and the download is explicit and properly named.
 *
 * ## The download filename
 *
 * A blob URL downloads as its uuid. `download` on the anchor renames it, which
 * matters the moment a reviewer saves two of these: `rohan-pro-aadhaar-front.jpg`
 * against `babc0061-de03-40fc-87c6-bb7466036eb5`.
 *
 * ## No `window.open`
 *
 * The bytes are already in memory as a blob. Re-opening them in a tab would
 * leave the same uuid URL this replaces.
 */
function DocumentViewer({
  open,
  onOpenChange,
  src,
  isPdf,
  contentType,
  doc,
  proName,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  src: string;
  isPdf: boolean;
  contentType: string;
  doc: ProDocument;
  proName: string;
}) {
  const label = DOCUMENT_TYPE_LABEL[doc.type];

  // `image/jpeg` -> `jpg`. Falls back to `jpg` rather than leaving the file
  // extensionless, which Windows opens with nothing at all.
  const extension = isPdf
    ? "pdf"
    : (contentType.split("/")[1]?.replace("jpeg", "jpg").split("+")[0] ?? "jpg");
  const filename = `${proName} ${label}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {proName} · uploaded for identity verification
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <DocumentStatusBadge status={doc.status} />
          {doc.rejectionReason !== undefined && (
            <span className="text-caption text-critical-ink">
              {doc.rejectionReason}
            </span>
          )}
        </div>

        <div className="mt-3 overflow-hidden rounded-control border border-border bg-canvas">
          {isPdf ? (
            // A PDF is a document, not an image. Rendering it into an <img>
            // produces a broken-image icon over a file that uploaded fine.
            <iframe
              src={src}
              title={`${label} — ${proName}`}
              className="h-document w-full"
            />
          ) : (
            /* `contain`, not `cover`: the tile crops to fit a grid, but a
               reviewer has to read an Aadhaar number, and a cropped scan is
               exactly where that number goes missing. */
            <img
              src={src}
              alt={`${label} for ${proName}`}
              className="max-h-document w-full bg-structure object-contain"
            />
          )}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button asChild>
            <a href={src} download={`${filename}.${extension}`}>
              <IoDownloadOutline />
              Download
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Admin 14 as its own tab — the cross-pro document queue.
 *
 * Same tiles as the approval card, grouped by pro. This exists separately from
 * Approvals because verifying documents and deciding registrations are done by
 * different people at different times: a reviewer works through scans in bulk,
 * while approving a pro is a judgement made once their file is complete.
 */
function DocumentsTab() {
  const { data: pending, status, ensure } = useDocumentsPendingProsResource();
  const error = status === "error" ? "Could not load." : null;

  const load = React.useCallback(() => {
    void ensure().then(() => {
      const items = useDocumentsPendingProsResource.getState().data ?? [];
      return Promise.all(
        items.map((p) => useProDetailResource.getState().ensure(p.id)),
      );
    });
  }, [ensure]);

  React.useEffect(() => load(), [load]);

  const entries = useProDetailResource((s) => s.entries);

  /** One remarks field per pro, required to reject any of their documents. */
  const [remarks, setRemarks] = React.useState<Record<string, string>>({});

  const decideDoc = (
    proId: string,
    docType: DocumentType,
    status: "approved" | "rejected",
  ) => {
    const reason = (remarks[proId] ?? "").trim();
    if (status === "rejected" && reason === "") {
      toast.error("Add a remark saying what is wrong with that document.");
      return;
    }

    const previous = useProDetailResource.getState().entries[proId]?.data;
    if (!previous) return;

    useProDetailResource.getState().set(proId, {
      ...previous,
      documents: previous.documents.map((doc) =>
        doc.type === docType
          ? {
              ...doc,
              status,
              ...(status === "rejected"
                ? { rejectionReason: reason }
                : { rejectionReason: undefined }),
            }
          : doc,
      ),
    });

    void reviewProDocument(proId, docType, status, reason || undefined)
      .then(() =>
        toast.success(
          `${DOCUMENT_TYPE_LABEL[docType]} ${status === "approved" ? "verified" : "rejected"}`,
        ),
      )
      .catch((err: unknown) => {
        // Reverted, or the tile would keep a verdict the database never took.
        useProDetailResource.getState().set(proId, previous);
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Could not record that document review.",
        );
      });
  };

  if (error) {
    return (
      <div className="rounded-card border border-border bg-surface">
        <ErrorState
          icon={<IoWarningOutline />}
          title="The document queue could not load"
          action={{ label: "Try again", onClick: load }}
        />
      </div>
    );
  }

  if (!pending) return <Skeleton className="h-block-lg rounded-card" />;

  if (pending.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface">
        <EmptyState
          icon={<IoDocumentTextOutline />}
          title="No documents waiting"
          description="Aadhaar, PAN and bank details from new registrations appear here for verification."
        />
      </div>
    );
  }

  const outstanding = pending.reduce((n, p) => {
    const docs = entries[p.id]?.data?.documents ?? [];
    return n + docs.filter((d) => d.status === "pending").length;
  }, 0);

  return (
    <div className="space-y-4">
      <p className="text-small text-ink-muted">
        {outstanding} document{outstanding === 1 ? "" : "s"} still to check
        across {pending.length} pro{pending.length === 1 ? "" : "s"}.
      </p>

      {pending.map((p) => {
        const detail = entries[p.id]?.data;
        return (
          <section
            key={p.id}
            className="overflow-hidden rounded-card border border-border bg-surface shadow-sm"
          >
            <header className="flex items-center gap-3 border-b border-border p-4">
              <Avatar className="size-avatar shrink-0">
                <AvatarFallback>{initials(p.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-small font-medium text-ink">{p.name}</p>
                <p className="truncate text-caption text-ink-muted">
                  {p.services.join(", ")} · {p.area}
                </p>
              </div>
            </header>

            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
              {!detail
                ? Array.from({ length: 4 }, (_, i) => (
                    <Skeleton key={i} className="aspect-video rounded-control" />
                  ))
                : detail.documents.map((doc) => (
                    <DocumentTile
                      key={doc.type}
                      proId={p.id}
                      proName={p.name}
                      doc={doc}
                      onApprove={() => decideDoc(p.id, doc.type, "approved")}
                      onReject={() => decideDoc(p.id, doc.type, "rejected")}
                    />
                  ))}
            </div>

            {/* A rejection the pro cannot act on is not a decision, so the
                reason is required here as well as on the Approvals tab. */}
            <div className="border-t border-border p-4">
              <Input
                inputSize="sm"
                value={remarks[p.id] ?? ""}
                onChange={(e) =>
                  setRemarks((r) => ({ ...r, [p.id]: e.target.value }))
                }
                placeholder="Remarks — required to reject a document"
                aria-label={`Remarks for ${p.name}`}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Settlements — **releasing earnings into pros' wallets.**
 *
 * The screen the manual settlement model exists for. A completed job records
 * what it is worth and pays nothing; CFC decides when the money moves, and
 * this is where that decision is made.
 *
 * ## Why this is not the Wallet tab
 *
 * Wallet shows money pros **already hold** and can withdraw. This shows money
 * CFC **owes and has not released**. They are different liabilities at
 * different stages and must never be added together on one figure — a
 * combined "owed" total would be double-counted the moment a settlement was
 * released.
 *
 * ## Matured vs. pending
 *
 * `SETTLEMENT_DAYS` is the window quoted to the pro, not a lock: an operator
 * may release early, which is the point of doing it by hand. So the queue
 * separates what is already late from what is simply owed, and sorts by who
 * has waited longest — that pro is the one with a grievance.
 */
function SettlementsTab({ onOpenWallet }: { onOpenWallet: (id: string) => void }) {
  const [queue, setQueue] = React.useState<SettlementQueue | null>(null);
  const [search, setSearch] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setError(null);
    getSettlementQueue()
      .then(setQueue)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Could not load."),
      );
  }, []);

  React.useEffect(() => load(), [load]);

  const visible = React.useMemo(() => {
    const rows = queue?.rows ?? [];
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => r.proName.toLowerCase().includes(q)) : rows;
  }, [queue, search]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Owed to pros"
          value={formatCurrency(queue?.totalPendingPaise ?? 0)}
          loading={queue === null}
          hint="earned, not yet released"
        />
        <StatCard
          label="Past the 5-day window"
          value={formatCurrency(queue?.totalMaturedPaise ?? 0)}
          loading={queue === null}
          hint="release this first"
        />
        <StatCard
          label="Pros awaiting settlement"
          value={queue?.proCount ?? 0}
          loading={queue === null}
          hint="with something outstanding"
        />
      </div>

      {/* Said plainly, because an operator could otherwise release a
          settlement and then wonder why the pro's withdrawal will not send.
          The two steps are independent and only the second needs the keys. */}
      {queue !== null && !queue.transferable && (
        <InlineAlert tone="clock" title="Withdrawals cannot be sent yet">
          RazorpayX is not configured, so an approved payout cannot actually
          reach a pro&apos;s bank. Releasing a settlement still works — it moves
          money into their CFC wallet — but they will not be able to withdraw
          it until the keys are in place.
        </InlineAlert>
      )}

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by pro name"
          searchLabel="Search settlements"
          resultLabel={
            queue ? `${visible.length} of ${queue.rows.length}` : undefined
          }
        />

        {error ? (
          <ErrorState
            icon={<IoWarningOutline />}
            title="The settlement queue could not load"
            action={{ label: "Try again", onClick: load }}
          />
        ) : queue === null ? (
          <ProListSkeleton />
        ) : visible.length === 0 ? (
          search ? (
            <NoResultsState onClearFilters={() => setSearch("")} />
          ) : (
            <EmptyState
              icon={<IoCashOutline />}
              title="Nothing to settle"
              description="Every completed job has been released. New ones appear here as pros finish work."
            />
          )
        ) : (
          <ul className="divide-y divide-border-soft">
            {visible.map((r) => (
              <li
                key={r.proId}
                className="flex flex-wrap items-center gap-3 p-4 transition-colors duration-fast hover:bg-canvas"
              >
                <button
                  type="button"
                  onClick={() => onOpenWallet(r.proId)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-left"
                >
                  <Avatar className="size-avatar shrink-0">
                    <AvatarFallback>{initials(r.proName)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-small font-medium text-ink">
                        {r.proName}
                      </span>
                      {r.maturedPaise > 0 && (
                        <Badge tone="critical" dot>
                          {formatCurrency(r.maturedPaise)} overdue
                        </Badge>
                      )}
                    </span>
                    <span className="tabular block text-caption text-ink-muted">
                      {r.jobCount} {r.jobCount === 1 ? "job" : "jobs"} · oldest{" "}
                      {formatDate(r.oldestCompletedAt)}
                      {r.walletAvailablePaise > 0 && (
                        <> · {formatCurrency(r.walletAvailablePaise)} in wallet</>
                      )}
                    </span>
                  </span>
                </button>

                <span className="w-amount text-right">
                  <span className="tabular block text-body font-semibold text-ink">
                    {formatCurrency(r.pendingPaise)}
                  </span>
                  <span className="block text-caption text-ink-faint">
                    to release
                  </span>
                </span>

                <TransferDialog row={r} onDone={load} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * Releasing one pro's earnings, with the amount editable.
 *
 * It opens pre-filled with everything owed, because that is the ordinary
 * action and an operator should not have to retype a figure the system
 * already knows. Editing it **down** is allowed and defers the remainder —
 * the jobs keep what is still owed and come back in the next batch. Editing
 * it up is refused by the server, and blocked here too so the operator finds
 * out before they commit rather than after.
 *
 * The per-job breakdown is loaded on open rather than up front: the queue
 * list would otherwise pay one request per pro to show figures nobody has
 * asked to see yet.
 */
function TransferDialog({
  row,
  onDone,
}: {
  row: ProSettlementQueueRow;
  onDone: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [rupees, setRupees] = React.useState("");
  const [jobs, setJobs] = React.useState<UnsettledJobRow[] | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    // Rupees, not paise: an operator types ₹3,600 and not 360000.
    setRupees(String(row.pendingPaise / 100));
    setJobs(null);
    void getUnsettledJobs(row.proId)
      .then(setJobs)
      .catch(() => setJobs([]));
  }, [open, row.proId, row.pendingPaise]);

  const typed = Number(rupees);
  const paise = Number.isFinite(typed) ? Math.round(typed * 100) : 0;
  const tooMuch = paise > row.pendingPaise;
  const valid = rupees.trim() !== "" && paise > 0 && !tooMuch;
  const remainder = row.pendingPaise - paise;

  const submit = () => {
    if (!valid) return;
    setBusy(true);
    transferSettlement(row.proId, paise)
      .then((result) => {
        usePayoutsResource.getState().invalidate();
        toast.success(
          result.remainingPaise > 0
            ? `${formatCurrency(result.creditedPaise)} released. ${formatCurrency(result.remainingPaise)} still owed.`
            : `${formatCurrency(result.creditedPaise)} released to ${row.proName}.`,
        );
        setOpen(false);
        onDone();
      })
      .catch((e: unknown) =>
        toast.error(
          e instanceof ApiError ? e.message : "Could not release that.",
        ),
      )
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm">
          <IoWalletOutline className="size-4" aria-hidden="true" />
          Transfer
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release earnings to {row.proName}</DialogTitle>
          <DialogDescription>
            This credits their CFC wallet, which they can then withdraw to
            their bank. It does not send money to their bank by itself.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <FormField
            label="Amount to release (₹)"
            required
            help={`${formatCurrency(row.pendingPaise)} outstanding across ${row.jobCount} ${row.jobCount === 1 ? "job" : "jobs"}.`}
            {...(tooMuch
              ? {
                  error: `That is more than the ${formatCurrency(row.pendingPaise)} outstanding.`,
                }
              : {})}
          >
            <Input
              type="number"
              min={0}
              step="0.01"
              value={rupees}
              onChange={(e) => setRupees(e.target.value)}
              trailing="₹"
              className="tabular"
              aria-label="Amount to release in rupees"
            />
          </FormField>

          {/* The consequence of editing it down, stated before they commit. */}
          {valid && remainder > 0 && (
            <InlineAlert tone="info" title="The rest stays owed">
              {formatCurrency(remainder)} will remain outstanding and appear in
              the next batch. Nothing is written off.
            </InlineAlert>
          )}

          <div className="rounded-card border border-border">
            <p className="border-b border-border px-3 py-2 text-caption font-medium text-ink">
              Jobs this covers, oldest first
            </p>
            {jobs === null ? (
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-line-lg" />
              </div>
            ) : jobs.length === 0 ? (
              <p className="px-3 py-2 text-caption text-ink-muted">
                Nothing outstanding.
              </p>
            ) : (
              <ul className="divide-y divide-border-soft">
                {jobs.map((j) => (
                  <li
                    key={j.bookingId}
                    className="flex items-baseline justify-between gap-3 px-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="tabular block truncate text-caption text-ink">
                        {j.bookingReference}
                      </span>
                      <span className="block text-caption text-ink-muted">
                        {formatDate(j.completedAt)}
                        {j.matured ? " · overdue" : ""}
                        {j.creditedPaise > 0
                          ? ` · ${formatCurrency(j.creditedPaise)} already released`
                          : ""}
                      </span>
                    </span>
                    <span className="tabular shrink-0 text-caption font-medium text-ink">
                      {formatCurrency(j.owedPaise)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!valid || busy}
          >
            {busy ? "Releasing…" : `Release ${formatCurrency(paise)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Admin 16 — Pro wallet.
 *
 * Inventory: "Balance, job-wise credits, pending payouts, manual adjustment."
 *
 * A wallet ledger is money owed to real people, so the screen leads with the
 * total liability rather than with a list. An operator opening this is usually
 * answering "how much do we owe tonight" before they are answering anything
 * about an individual.
 */
function WalletTab({ onOpenWallet }: { onOpenWallet: (id: string) => void }) {
  const { data: rows, status, ensure, set: setRows } = useApprovedProsResource();
  const error = status === "error" ? "Could not load." : null;
  const { data: payoutsData, ensure: ensurePayouts } = usePayoutsResource();
  const payouts = payoutsData ?? [];
  const [search, setSearch] = React.useState("");

  const load = React.useCallback(() => {
    void ensure();
  }, [ensure]);

  React.useEffect(() => load(), [load]);
  React.useEffect(() => {
    void ensurePayouts();
  }, [ensurePayouts]);

  // A balance with a request already against it must not be settled twice.
  const requestedFor = React.useCallback(
    (proId: string) =>
      payouts.find(
        (p) =>
          p.proId === proId &&
          (p.status === "pending" || p.status === "approved"),
      ),
    [payouts],
  );

  const applyAdjustment = (proId: string, newBalancePaise: number) => {
    const current = useApprovedProsResource.getState().data;
    if (!current) return;
    setRows(
      current.map((p) =>
        p.id === proId ? { ...p, pendingPayoutPaise: newBalancePaise } : p,
      ),
    );
  };

  const visible = React.useMemo(() => {
    const items = rows ?? [];
    const q = search.trim().toLowerCase();
    const matched = q
      ? items.filter((p) => p.name.toLowerCase().includes(q))
      : items;
    // Largest balance first — the money that matters most is the money most of
    // it is sitting in.
    return [...matched].sort(
      (a, b) => b.pendingPayoutPaise - a.pendingPayoutPaise,
    );
  }, [rows, search]);

  const owed = (rows ?? []).reduce((s, p) => s + p.pendingPayoutPaise, 0);
  const withBalance = (rows ?? []).filter((p) => p.pendingPayoutPaise > 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Owed to pros"
          value={formatCurrency(owed)}
          loading={rows === null}
          hint="across every wallet"
        />
        <StatCard
          label="Pros with a balance"
          value={withBalance.length}
          loading={rows === null}
          hint="waiting on a payout"
        />
        <StatCard
          label="Largest single balance"
          value={formatCurrency(
            withBalance.reduce((m, p) => Math.max(m, p.pendingPayoutPaise), 0),
          )}
          loading={rows === null}
          hint="settle this one first"
        />
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by pro name"
          searchLabel="Search wallets"
          resultLabel={
            rows ? `${visible.length} of ${rows.length}` : undefined
          }
        />

        {error ? (
          <ErrorState
            icon={<IoWarningOutline />}
            title="The wallets could not load"
            action={{ label: "Try again", onClick: load }}
          />
        ) : !rows ? (
          <ProListSkeleton />
        ) : visible.length === 0 ? (
          search ? (
            <NoResultsState onClearFilters={() => setSearch("")} />
          ) : (
            <EmptyState
              icon={<IoWalletOutline />}
              title="No approved pros yet"
              description="Wallets appear once a pro is verified and starts completing jobs."
            />
          )
        ) : (
          <ul className="divide-y divide-border-soft">
            {visible.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-3 p-4 transition-colors duration-fast hover:bg-canvas"
              >
                <button
                  type="button"
                  onClick={() => onOpenWallet(p.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-left"
                >
                  <Avatar className="size-avatar shrink-0">
                    <AvatarFallback>{initials(p.name)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-small font-medium text-ink">
                        {p.name}
                      </span>
                      {requestedFor(p.id) && (
                        <Badge tone="clock" dot>
                          Payout requested
                        </Badge>
                      )}
                    </span>
                    <span className="tabular block text-caption text-ink-muted">
                      {p.area} · {p.jobsCompleted} jobs
                    </span>
                  </span>
                </button>

                <span className="w-amount text-right">
                  <span className="tabular block text-body font-semibold text-ink">
                    {formatCurrency(p.pendingPayoutPaise)}
                  </span>
                  <span className="block text-caption text-ink-faint">
                    view ledger
                  </span>
                </span>

                <AdjustDialog
                  proId={p.id}
                  proName={p.name}
                  balancePaise={p.pendingPayoutPaise}
                  onApplied={applyAdjustment}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * One pro's wallet, opened from the ledger. Admin 16.
 *
 * The list answers "how much" — this answers "made of what". A balance with no
 * breakdown is a number a pro will dispute and an operator cannot defend, so
 * every credit shows the job that produced it, the gross, and the CFC fee taken
 * from it.
 *
 * Payout requests sit above the ledger rather than inside it: a request is money
 * ABOUT to leave, and an operator settling tonight needs to see it before
 * reading history.
 */
function WalletDetailPanel({ proId }: { proId: string }) {
  const { data: pro, status: proStatus } = useKeyedEntry(useProDetailResource, proId);
  const [entries, setEntries] = React.useState<WalletEntry[] | null>(null);
  const { data: payoutsData, ensure: ensurePayouts } = usePayoutsResource();
  const payouts = (payoutsData ?? []).filter((x) => x.proId === proId);
  const [unsettled, setUnsettled] = React.useState<UnsettledJobRow[] | null>(null);
  // The bookingId being released, "all" for the batch action, or null — only
  // one release can be in flight at a time, so every button in the list can
  // share this instead of each tracking its own busy flag.
  const [releasing, setReleasing] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setError(null);
    Promise.all([
      getWalletEntries(proId),
      getUnsettledJobs(proId),
    ])
      .then(([e, jobs]) => {
        setEntries(e);
        setUnsettled(jobs);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Could not load."),
      );
  }, [proId]);

  React.useEffect(() => load(), [load]);
  React.useEffect(() => {
    void useProDetailResource.getState().ensure(proId);
  }, [proId]);
  React.useEffect(() => {
    void ensurePayouts();
  }, [ensurePayouts]);

  /**
   * Release through one job, or the whole queue.
   *
   * `settlePro` only ever takes an amount and allocates it oldest job first
   * (`services/earnings.ts`) — there is no "release exactly this booking"
   * endpoint, and deliberately so: it is what keeps a pro who has waited
   * longest from being skipped for one who completed a job five minutes ago.
   * So a job's own button releases **everything owed up to and including
   * it** — which, worked top-to-bottom, is indistinguishable from releasing
   * jobs one at a time, and never lets a newer job jump the queue.
   */
  const release = (throughBookingId: string | null) => {
    if (unsettled === null || unsettled.length === 0 || pro === null) return;
    const amountPaise =
      throughBookingId === null
        ? unsettled.reduce((t, j) => t + j.owedPaise, 0)
        : unsettled
            .slice(0, unsettled.findIndex((j) => j.bookingId === throughBookingId) + 1)
            .reduce((t, j) => t + j.owedPaise, 0);
    if (amountPaise <= 0) return;

    setReleasing(throughBookingId ?? "all");
    transferSettlement(proId, amountPaise)
      .then((result) => {
        usePayoutsResource.getState().invalidate();
        toast.success(`${formatCurrency(result.creditedPaise)} released to ${pro.name}.`);
        load();
      })
      .catch((e: unknown) =>
        toast.error(e instanceof ApiError ? e.message : "Could not release that."),
      )
      .finally(() => setReleasing(null));
  };

  if (error || proStatus === "error") {
    return (
      <SheetBody>
        <ErrorState
          icon={<IoWarningOutline />}
          title="This wallet could not load"
          description={error ?? "Could not load."}
          action={{
            label: "Try again",
            onClick: () => {
              load();
              void useProDetailResource.getState().ensure(proId);
            },
          }}
        />
      </SheetBody>
    );
  }

  if (!pro || !entries) {
    return (
      <SheetBody className="space-y-4">
        <Skeleton className="h-block-xs rounded-card" />
        <Skeleton className="h-block-md rounded-card" />
      </SheetBody>
    );
  }

  const credits = entries.filter((e) => e.kind === "credit");
  const feeTotal = credits.reduce((s, e) => s + (e.feePaise ?? 0), 0);
  const gstTotal = credits.reduce((s, e) => s + (e.gstPaise ?? 0), 0);
  const grossTotal = credits.reduce((s, e) => s + (e.grossPaise ?? 0), 0);
  // The rate actually applied to this pro's jobs, not a hardcoded guess —
  // `platformFeeBps` is admin-editable, so a literal percentage here drifts
  // from reality the moment it's changed.
  const feePercent = grossTotal > 0 ? Math.round((feeTotal / grossTotal) * 1000) / 10 : 0;
  const deductions = entries
    .filter((e) => e.amountPaise < 0)
    .reduce((s, e) => s + e.amountPaise, 0);
  const requested = payouts.filter(
    (p) => p.status === "pending" || p.status === "approved",
  );

  return (
    <>
      <SheetHeader>
        <SheetTitle>{pro.name}</SheetTitle>
        <p className="text-caption text-ink-muted">
          Wallet · {pro.area} · {pro.jobsCompleted} jobs completed
        </p>
      </SheetHeader>

      <SheetBody className="space-y-4">
        {/* The balance, and what it is made of. */}
        <DetailCard>
          <p className="text-caption text-ink-muted">Pending balance</p>
          <p className="tabular mt-1 text-display font-semibold text-ink">
            {formatCurrency(pro.pendingPayoutPaise)}
          </p>
          <div className="mt-3 border-t border-border-soft pt-3">
            <DetailList>
              <DetailRow
                label={`Earned on ${credits.length} job${credits.length === 1 ? "" : "s"}`}
                value={formatCurrency(grossTotal)}
                tabular
              />
              <DetailRow
                label="GST (18%)"
                value={`− ${formatCurrency(gstTotal)}`}
                tabular
              />
              <DetailRow
                label={`CFC fee (${feePercent}%)`}
                value={`− ${formatCurrency(feeTotal)}`}
                tabular
              />
              {deductions < 0 && (
                <DetailRow
                  label="Penalties and corrections"
                  value={formatCurrency(deductions)}
                  tabular
                />
              )}
            </DetailList>
          </div>
        </DetailCard>

        {/* Completed jobs CFC has not yet released into the wallet above —
            the other liability, never summed with the balance. A button per
            job plus one for the whole queue, so an operator does not have to
            leave this panel and reopen the Settlements tab's Transfer dialog
            just to release what they are already looking at. */}
        {unsettled !== null && unsettled.length > 0 && (
          <DetailCard title="Pending settlement" padded={false}>
            <div className="flex items-center justify-between gap-3 border-b border-border-soft px-4 py-3">
              <p className="text-small text-ink-muted">
                {formatCurrency(unsettled.reduce((t, j) => t + j.owedPaise, 0))}{" "}
                owed across {unsettled.length}{" "}
                {unsettled.length === 1 ? "job" : "jobs"}
              </p>
              <Button
                variant="secondary"
                size="sm"
                disabled={releasing !== null}
                loading={releasing === "all"}
                onClick={() => release(null)}
              >
                Release all
              </Button>
            </div>
            <ul className="divide-y divide-border-soft">
              {unsettled.map((j) => (
                <li
                  key={j.bookingId}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={releasing !== null}
                    loading={releasing === j.bookingId}
                    onClick={() => release(j.bookingId)}
                  >
                    Release
                  </Button>
                  <span className="min-w-0 flex-1">
                    <span className="tabular block truncate text-small text-ink">
                      {j.bookingReference}
                    </span>
                    <span className="block text-caption text-ink-muted">
                      {formatDate(j.completedAt)}
                      {j.matured ? " · overdue" : ""}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-small font-medium text-ink">
                    {formatCurrency(j.owedPaise)}
                  </span>
                </li>
              ))}
            </ul>
          </DetailCard>
        )}

        {/* Admin 16 — "pending payouts". Money already requested against this
            balance, so an operator does not settle it twice. */}
        <DetailCard title="Payout requests" padded={false}>
          {requested.length === 0 ? (
            <p className="px-4 pb-4 text-small text-ink-muted">
              No payout requested. The pro triggers one from the Pro app
              once CFC has released earnings into their wallet.
            </p>
          ) : (
            <ul className="divide-y divide-border-soft">
              {requested.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <span className="min-w-0">
                    <span className="tabular block text-small font-medium text-ink">
                      {formatCurrency(p.amountPaise)}
                    </span>
                    <span className="tabular block text-caption text-ink-muted">
                      {p.method.toUpperCase()} ···· {p.destinationLast4} ·{" "}
                      {formatSchedule(p.requestedAt)}
                    </span>
                  </span>
                  <PayoutStatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          )}
        </DetailCard>

        {/* Admin 16 — "job-wise credits". */}
        <DetailCard title="Ledger" padded={false}>
          {entries.length === 0 ? (
            <p className="px-4 pb-4 text-small text-ink-muted">
              Nothing in this wallet yet. Credits appear as jobs are completed
              and settled.
            </p>
          ) : (
            <ul className="divide-y divide-border-soft">
              {entries.map((e) => (
                <li key={e.id} className="px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-small text-ink",
                          e.kind === "credit" && "tabular font-medium",
                        )}
                      >
                        {e.label}
                      </span>
                      <span className="tabular block text-caption text-ink-faint">
                        {formatSchedule(e.at)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "tabular shrink-0 text-small font-medium",
                        e.amountPaise < 0 ? "text-critical-ink" : "text-ink",
                      )}
                    >
                      {e.amountPaise < 0 ? "− " : "+ "}
                      {formatCurrency(Math.abs(e.amountPaise))}
                    </span>
                  </div>

                  {/* A credit shows the split, so the pro and the admin are
                      reading the same arithmetic. */}
                  {e.kind === "credit" && e.grossPaise !== undefined && (
                    <p className="tabular mt-1 text-caption text-ink-muted">
                      {formatCurrency(e.grossPaise)} job value −{" "}
                      {formatCurrency(e.gstPaise ?? 0)} GST −{" "}
                      {formatCurrency(e.feePaise ?? 0)} CFC fee
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DetailCard>
      </SheetBody>
    </>
  );
}

/**
 * Manual adjustment.
 *
 * Deliberately two explicit buttons rather than a signed number. "Enter -150 to
 * deduct" is a field that produces the wrong sign under time pressure, and the
 * wrong sign on a payout is money that has to be chased back.
 */
function AdjustDialog({
  proId,
  proName,
  balancePaise,
  onApplied,
}: {
  proId: string;
  proName: string;
  balancePaise: number;
  onApplied: (proId: string, newBalancePaise: number) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [direction, setDirection] = React.useState<"add" | "deduct">("deduct");
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setAmount("");
      setReason("");
      setDirection("deduct");
    }
  }, [open]);

  const rupees = Number(amount);
  const valid = amount.trim() !== "" && !Number.isNaN(rupees) && rupees > 0;
  const paise = Math.round(rupees * 100);
  const overdrawn = direction === "deduct" && paise > balancePaise;
  const canApply = valid && reason.trim() !== "" && !overdrawn;

  const apply = () => {
    if (!canApply) return;
    setBusy(true);
    const delta = direction === "add" ? paise : -paise;
    void adjustProWallet(proId, delta, reason)
      .then((result) => {
        onApplied(proId, result.availablePaise);
        toast.success(
          `${formatCurrency(paise)} ${direction === "add" ? "added to" : "deducted from"} ${proName}`,
        );
        setOpen(false);
      })
      .catch((err: unknown) => {
        toast.error(
          err instanceof ApiError ? err.message : "Could not apply that adjustment.",
        );
      })
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          Adjust
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust {proName}&apos;s balance</DialogTitle>
          <DialogDescription>
            Currently {formatCurrency(balancePaise)} pending. Every adjustment is
            logged against your name.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div
            role="radiogroup"
            aria-label="Adjustment direction"
            className="grid grid-cols-2 gap-1 rounded-control bg-neutral-subtle p-1"
          >
            {(["deduct", "add"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={direction === d}
                onClick={() => setDirection(d)}
                className={cn(
                  "rounded-pill px-3 py-2 text-small transition-colors duration-fast",
                  direction === d
                    ? "bg-surface font-semibold text-ink shadow-sm"
                    : "font-medium text-ink-muted hover:text-ink",
                )}
              >
                {d === "deduct" ? "Deduct" : "Add"}
              </button>
            ))}
          </div>

          <FormField
            label="Amount"
            required
            {...(overdrawn
              ? { error: "More than this pro is owed." }
              : {})}
          >
            <Input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              trailing="₹"
              aria-label="Amount in rupees"
            />
          </FormField>

          <FormField label="Reason" required>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Correction for a duplicate settlement on CFC12345678."
            />
          </FormField>

          {valid && !overdrawn && (
            <p className="tabular rounded-card bg-canvas p-3 text-small text-ink-muted">
              New balance:{" "}
              <span className="font-semibold text-ink">
                {formatCurrency(
                  direction === "add"
                    ? balancePaise + paise
                    : balancePaise - paise,
                )}
              </span>
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="primary" onClick={apply} loading={busy} disabled={!canApply}>
            Apply adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Admin 18 — Payout approval.
 *
 * Inventory: "Pending payouts list, approve individual or batch, transfer
 * status."
 *
 * Batch approval is the point. A daily payout run is dozens of transfers, and
 * approving them one at a time is how an operator ends up skipping the checks
 * entirely — so selection and a bulk action are the primary path, with the
 * per-row button kept for the one-off.
 */
function PayoutsTab({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const [rows, setRows] = React.useState<Payout[] | null>(null);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [sendingId, setSendingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setError(null);
    getPayoutQueue("all")
      .then(setRows)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Could not load."),
      );
  }, []);

  React.useEffect(() => load(), [load]);

  const pending = (rows ?? []).filter((p) => p.status === "pending");
  const failed = (rows ?? []).filter((p) => p.status === "failed");
  const pendingTotal = pending.reduce((s, p) => s + p.amountPaise, 0);

  /**
   * Admin 18 — approve, individually or in a batch.
   *
   * This used to map the rows to `approved` in local state and show a toast.
   * The pro was still waiting, and the operator had no way to know — the worst
   * version of that bug, because it is someone's pay.
   *
   * Not optimistic. Every other write on these screens moves first and reverts
   * on failure, but this one commits CFC to a transfer: showing "approved" for
   * money that did not get approved is the one failure here worth avoiding
   * outright. One request for the whole batch, so a dropped connection cannot
   * leave half the queue approved.
   */
  const approve = (ids: string[]) => {
    const total = (rows ?? [])
      .filter((r) => ids.includes(r.id))
      .reduce((s, r) => s + r.amountPaise, 0);

    void approvePayouts(ids)
      .then((result) => {
        setRows(
          (rs) =>
            rs?.map((x) =>
              result.approved.includes(x.id)
                ? { ...x, status: "approved" as const }
                : x,
            ) ?? rs,
        );
        setSelected((sel) => sel.filter((id) => !ids.includes(id)));
        // This queue is a different endpoint than `usePayoutsResource`
        // (`getPayoutQueue` vs `getPayouts`), but both describe the same
        // underlying payout rows — invalidate the other cache too.
        usePayoutsResource.getState().invalidate();

        if (result.approved.length > 0) {
          toast.success(
            result.approved.length === 1
              ? `${formatCurrency(total)} approved`
              : `${result.approved.length} payouts approved — ${formatCurrency(total)} total`,
          );
        }
        // Already decided elsewhere — two operators on one queue. Said plainly
        // rather than silently dropped, or the count will not match what they
        // selected.
        if (result.skipped.length > 0) {
          toast.error(
            `${result.skipped.length} had already been decided and were left alone.`,
          );
          load();
        }
      })
      .catch((err: unknown) => {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Could not approve those payouts.",
        );
      });
  };

  /**
   * Admin 18 — actually send an approved payout. **Money leaves CFC here.**
   *
   * Separate from approval because approving is reviewable and a transfer is
   * not. It answers 503 while RazorpayX is unkeyed, and that refusal is
   * surfaced as the server worded it rather than softened: an operator needs
   * to know the money did **not** go, because the alternative is telling a
   * pro it did.
   */
  const send = (id: string) => {
    setSendingId(id);
    void sendPayoutTransfer(id)
      .then(() => {
        toast.success("Transfer sent.");
        usePayoutsResource.getState().invalidate();
        load();
      })
      .catch((err: unknown) => {
        toast.error(
          err instanceof ApiError ? err.message : "Could not send that transfer.",
        );
        // Reloaded either way: a failure records its reason on the row, and
        // the operator should see it.
        load();
      })
      .finally(() => setSendingId(null));
  };

  /**
   * Admin 18 — reject a payout **before it's been sent**.
   *
   * Only offered on `pending` rows, not `approved` ones: once a transfer has
   * been sent, `approved` can mean "accepted, awaiting RazorpayX's
   * confirmation" rather than "not sent yet" — this screen doesn't currently
   * distinguish the two, and rejecting (which credits the wallet back)
   * against a transfer that may still land would double the pro's money.
   * Send-then-fail is already handled server-side without this button.
   */
  const reject = (id: string) => {
    const reason = window.prompt("Why is this payout being rejected?")?.trim();
    if (!reason) return;

    void rejectPayout(id, reason)
      .then(() => {
        toast.success("Payout rejected and returned to the pro's wallet.");
        usePayoutsResource.getState().invalidate();
        load();
      })
      .catch((err: unknown) => {
        toast.error(
          err instanceof ApiError ? err.message : "Could not reject that payout.",
        );
      });
  };

  const selectedTotal = (rows ?? [])
    .filter((r) => selected.includes(r.id))
    .reduce((s, r) => s + r.amountPaise, 0);

  const columns: Column<Payout>[] = [
    {
      id: "pro",
      header: "Pro",
      skeletonWidth: "w-line-md",
      cell: (p) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetail(p.proId);
          }}
          className="rounded-pill font-medium text-action hover:underline"
        >
          {p.proName}
        </button>
      ),
    },
    {
      id: "amount",
      header: "Amount",
      align: "right",
      tabular: true,
      skeletonWidth: "w-line-xs",
      cell: (p) => (
        <span className="font-medium text-ink">
          {formatCurrency(p.amountPaise)}
        </span>
      ),
    },
    {
      id: "method",
      header: "To",
      hideBelow: 780,
      skeletonWidth: "w-line-sm",
      cell: (p) => (
        <span className="tabular text-ink-muted">
          {p.method.toUpperCase()} ···· {p.destinationLast4}
        </span>
      ),
    },
    {
      id: "requested",
      header: "Requested",
      hideBelow: 1000,
      tabular: true,
      skeletonWidth: "w-line-md",
      cell: (p) => (
        <span className="text-ink-muted">{formatSchedule(p.requestedAt)}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      skeletonWidth: "w-line-sm",
      cell: (p) => <PayoutStatusBadge status={p.status} />,
    },
    {
      id: "action",
      header: "",
      align: "right",
      cell: (p) =>
        p.status === "pending" ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                reject(p.id);
              }}
            >
              <IoCloseOutline className="text-critical" />
              Reject
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                approve([p.id]);
              }}
            >
              <IoCheckmarkOutline />
              Approve
            </Button>
          </div>
        ) : p.status === "approved" ? (
          // The irreversible step, so it is its own button rather than a
          // consequence of approving.
          <Button
            variant="primary"
            size="sm"
            disabled={sendingId === p.id}
            onClick={(e) => {
              e.stopPropagation();
              send(p.id);
            }}
          >
            {sendingId === p.id ? "Sending…" : "Send transfer"}
          </Button>
        ) : null,
    },
  ];

  const card: CardLayout<Payout> = {
    title: (p) => p.proName,
    badge: (p) => <PayoutStatusBadge status={p.status} />,
    lines: [
      (p) => `${p.method.toUpperCase()} ···· ${p.destinationLast4}`,
      (p) => formatSchedule(p.requestedAt),
    ],
    trailing: (p) => (
      <span className="tabular">{formatCurrency(p.amountPaise)}</span>
    ),
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Awaiting approval"
          value={pending.length}
          loading={rows === null}
          hint={formatCurrency(pendingTotal)}
        />
        <StatCard
          label="Failed transfers"
          value={failed.length}
          loading={rows === null}
          hint={failed.length === 0 ? "none" : "retry or check the account"}
          goodWhen="down"
          {...(failed.length > 0
            ? { delta: { value: "failed", direction: "up" as const } }
            : {})}
        />
        <StatCard
          label="Paid out"
          value={(rows ?? []).filter((p) => p.status === "paid").length}
          loading={rows === null}
          hint="settled to bank or UPI"
        />
      </div>

      {failed.length > 0 && (
        <InlineAlert
          tone="critical"
          title={`${failed.length} transfer${failed.length === 1 ? "" : "s"} failed`}
        >
          The pro has not been paid. Check the bank details on their profile
          before retrying.
        </InlineAlert>
      )}

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
        <DataTable
          columns={columns}
          rows={rows ?? []}
          rowKey={(p) => p.id}
          card={card}
          loading={rows === null}
          error={error}
          onRetry={load}
          caption="Pro payouts"
          selectionNoun="payout"
          selectedIds={selected}
          onSelectionChange={setSelected}
          bulkBar={({ selectedIds, clear }) => (
            <>
              <span className="tabular">
                {formatCurrency(selectedTotal)} total
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  approve(selectedIds);
                  clear();
                }}
              >
                <IoCheckmarkOutline />
                Approve selected
              </Button>
            </>
          )}
          empty={
            <EmptyState
              icon={<IoCashOutline />}
              title="No payouts requested"
              description="Pros trigger a payout from the Pro app once CFC has released earnings into their wallet. Approve it, then send the transfer."
            />
          }
        />
      </div>
    </div>
  );
}

/**
 * Admin 17 — Warning and penalty management.
 *
 * Inventory: "Issue warnings, apply penalties, track escalations."
 *
 * Escalation is the part that matters. A pro with three warnings is a different
 * conversation from a pro with one, so the screen counts per pro and surfaces
 * anyone at or past the threshold rather than presenting a flat log where the
 * pattern is invisible.
 */
const ESCALATION_THRESHOLD = 3;

const WARNING_REASONS = [
  "Did not arrive for an accepted job.",
  "Arrived outside the scheduled window without notice.",
  "Customer reported rude or unprofessional conduct.",
  "Left the job unfinished without informing support.",
  "Quoted above the template rate without justification.",
];

function WarningsTab({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const { data: rows, status, ensure, set: setRows } = useProWarningsResource();
  const error = status === "error" ? "Could not load." : null;

  const load = React.useCallback(() => {
    void ensure();
  }, [ensure]);

  React.useEffect(() => load(), [load]);

  // Count per pro so escalation is visible. A flat log hides the pattern that
  // the discipline system exists to catch.
  const byPro = React.useMemo(() => {
    const map = new Map<string, { name: string; count: number; penalty: number }>();
    for (const w of rows ?? []) {
      const cur = map.get(w.proId) ?? { name: w.proName, count: 0, penalty: 0 };
      cur.count += 1;
      cur.penalty += w.penaltyPaise;
      map.set(w.proId, cur);
    }
    return map;
  }, [rows]);

  const escalated = [...byPro.entries()].filter(
    ([, v]) => v.count >= ESCALATION_THRESHOLD,
  );
  const penaltyTotal = (rows ?? []).reduce((s, w) => s + w.penaltyPaise, 0);

  // The server returns the stored row, so the list shows what was actually
  // recorded rather than what the dialog hoped would be. A penalty writes a
  // wallet row in the same request, which is why the toast can name it.
  const issue = (w: ProWarning) => {
    setRows([w, ...(useProWarningsResource.getState().data ?? [])]);
    toast.success(
      w.penaltyPaise > 0
        ? `Warning issued to ${w.proName} — ${formatCurrency(w.penaltyPaise)} deducted`
        : `Warning issued to ${w.proName}`,
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Warnings issued"
          value={rows?.length ?? 0}
          loading={rows === null}
          hint="across every pro"
        />
        <StatCard
          label="At escalation"
          value={escalated.length}
          loading={rows === null}
          hint={`${ESCALATION_THRESHOLD} or more warnings`}
          goodWhen="down"
          {...(escalated.length > 0
            ? { delta: { value: "review", direction: "up" as const } }
            : {})}
        />
        <StatCard
          label="Penalties applied"
          value={formatCurrency(penaltyTotal)}
          loading={rows === null}
          hint="deducted from payouts"
        />
      </div>

      {escalated.length > 0 && (
        <InlineAlert
          tone="critical"
          title={`${escalated.length} pro${escalated.length === 1 ? "" : "s"} at ${ESCALATION_THRESHOLD} or more warnings`}
        >
          {escalated.map(([, v]) => v.name).join(", ")} — review whether to block
          rather than warn again.
        </InlineAlert>
      )}

      <div className="flex justify-end">
        <IssueWarningDialog onIssued={issue} />
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
        {error ? (
          <ErrorState
            icon={<IoWarningOutline />}
            title="The discipline record could not load"
            action={{ label: "Try again", onClick: load }}
          />
        ) : !rows ? (
          <ProListSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<IoShieldCheckmarkOutline />}
            title="No warnings issued"
            description="The discipline record is clean. Warnings and penalties appear here as they are issued."
          />
        ) : (
          <ul className="divide-y divide-border-soft">
            {rows.map((w) => {
              const count = byPro.get(w.proId)?.count ?? 1;
              return (
                <li key={w.id} className="p-4 transition-colors duration-fast hover:bg-canvas">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(w.proId)}
                          className="rounded-pill text-small font-medium text-action hover:underline"
                        >
                          {w.proName}
                        </button>
                        {count >= ESCALATION_THRESHOLD && (
                          <Badge tone="critical" dot>
                            {count} warnings
                          </Badge>
                        )}
                      </p>
                      <p className="mt-px text-small text-ink">{w.reason}</p>
                      <p className="mt-1 text-caption text-ink-faint">
                        {formatDate(w.issuedAt)} · issued by {w.issuedBy}
                      </p>
                    </div>
                    <span className="tabular w-amount shrink-0 text-right text-small font-medium">
                      {w.penaltyPaise > 0 ? (
                        <span className="text-critical-ink">
                          − {formatCurrency(w.penaltyPaise)}
                        </span>
                      ) : (
                        <span className="text-ink-faint">No penalty</span>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function IssueWarningDialog({
  onIssued,
}: {
  onIssued: (w: ProWarning) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const { data: prosData, ensure: ensurePros } = useApprovedProsResource();
  const pros = prosData ?? [];
  const [proId, setProId] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("");
  const [penalty, setPenalty] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setProId(null);
      setReason("");
      setPenalty("");
      setError(null);
      return;
    }
    void ensurePros();
  }, [open, ensurePros]);

  const pro = pros.find((p) => p.id === proId);
  const canIssue = pro !== undefined && reason.trim() !== "";

  const submit = () => {
    if (!pro || busy) return;
    setBusy(true);
    setError(null);
    // Rupees in the field, paise on the wire. `Math.round` before the cast,
    // or 49.99 arrives as 4998 — a rounding error in somebody's fine.
    issueWarning(pro.id, reason.trim(), Math.round(Number(penalty) * 100) || 0)
      .then((w) => {
        onIssued(w);
        setOpen(false);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Could not issue the warning."),
      )
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary">
          <IoShieldOutline />
          Issue a warning
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Issue a warning</DialogTitle>
          <DialogDescription>
            The pro sees this on their Warning screen. A penalty is deducted from
            their next payout.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* A searchable picker rather than a typed name: a warning against a
              misspelled name attaches to nobody. */}
          <FormField label="Pro" required>
            <Combobox
              options={pros.map((p) => ({
                value: p.id,
                label: p.name,
                description: `${p.services.join(", ")} · ${p.area}`,
              }))}
              value={proId}
              onChange={setProId}
              placeholder="Choose a pro"
              searchPlaceholder="Search by name"
              aria-label="Pro"
            />
          </FormField>

          <FormField label="Reason" required>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {WARNING_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={cn(
                      "rounded-pill border px-3 py-1 text-left text-caption",
                      "transition-colors duration-fast",
                      reason === r
                        ? "border-action bg-action-subtle text-action-press"
                        : "border-border-strong text-ink-muted hover:bg-canvas",
                    )}
                  >
                    {r.replace(/\.$/, "")}
                  </button>
                ))}
              </div>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Or describe what happened"
                aria-label="Reason"
              />
            </div>
          </FormField>

          <FormField
            label="Penalty"
            help="Leave empty for a warning with no deduction."
          >
            <Input
              type="number"
              min={0}
              value={penalty}
              onChange={(e) => setPenalty(e.target.value)}
              placeholder="0"
              trailing="₹"
              aria-label="Penalty in rupees"
            />
          </FormField>
        </div>

        {error !== null && (
          <InlineAlert tone="critical" title="The warning was not issued">
            {error}
          </InlineAlert>
        )}

        <DialogFooter>
          <Button
            variant="critical"
            onClick={submit}
            disabled={!canIssue || busy}
          >
            {busy ? "Issuing…" : "Issue warning"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Admin 12 + 15 — Pro detail and block/unblock.
 *
 * Inventory 12: "Full profile, documents, earnings history, job stats, ratings,
 * warnings." Inventory 15: "Toggle access, reason required, audit trail."
 *
 * The panel opens on a summary rather than on tabs. An operator opening a pro
 * almost always wants one fact — are they verified, are they blocked, what do
 * they owe, how many warnings — and making them choose a tab before seeing any
 * of it is the common failure of a detail view. The tabs are there for the
 * depth behind each of those facts.
 *
 * Block is the panel's header action because it is the one irreversible thing
 * on the screen, and it requires a reason for the same reason a status override
 * does: revoking someone's livelihood should leave a record of who did it and
 * why.
 */
function ProDetailPanel({ id }: { id: string }) {
  const { data: pro, status: proStatus } = useKeyedEntry(useProDetailResource, id);
  const [warnings, setWarnings] = React.useState<ProWarning[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  // `pro.blocked` only ever seeds this on load — see the block/unblock
  // finding in `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 3: `BlockDialog`'s
  // confirm handler never calls a server mutation, so this has always been
  // a client-only toggle, pre-existing and unrelated to this migration.
  const [blocked, setBlocked] = React.useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([useProDetailResource.getState().ensure(id), getProWarnings(id)])
      .then(([, w]) => {
        setWarnings(w);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Could not load."),
      )
      .finally(() => setLoading(false));
  }, [id]);

  React.useEffect(() => load(), [load]);
  React.useEffect(() => {
    if (pro) setBlocked(pro.blocked);
  }, [pro]);

  if (loading) {
    return (
      <SheetBody className="space-y-4">
        <Skeleton className="h-block-xs rounded-card" />
        <Skeleton className="h-block-md rounded-card" />
        <Skeleton className="h-block-sm rounded-card" />
      </SheetBody>
    );
  }

  if (error || proStatus === "error" || !pro) {
    return (
      <SheetBody>
        <ErrorState
          icon={<IoWarningOutline />}
          title="This pro could not be found"
          description={error ?? undefined}
          action={{ label: "Try again", onClick: load }}
        />
      </SheetBody>
    );
  }

  const verified = pro.documents.filter((d) => d.status === "approved").length;
  const rejected = pro.documents.filter((d) => d.status === "rejected").length;
  const penaltyTotal = warnings.reduce((s, w) => s + w.penaltyPaise, 0);

  return (
    <>
      <SheetHeader>
        <div className="flex items-start gap-3">
          <span className="relative shrink-0">
            <Avatar className="size-12">
              <AvatarFallback>{initials(pro.name)}</AvatarFallback>
            </Avatar>
            <span
              className={cn(
                "absolute -bottom-px -right-px size-3 rounded-full border-2 border-surface",
                pro.online ? "bg-live" : "bg-neutral",
              )}
              aria-label={pro.online ? "Online" : "Offline"}
            />
          </span>
          <div className="min-w-0 flex-1">
            <SheetTitle>{pro.name}</SheetTitle>
            <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
              <span className="tabular">{pro.id}</span>
              <span aria-hidden="true">·</span>
              <span>Joined {formatDate(pro.joinedAt)}</span>
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <ProApprovalBadge status={pro.approvalStatus} />
              {blocked && <ProBlockedBadge />}
              <ProAvailabilityBadge online={pro.online} />
            </p>
          </div>
        </div>
      </SheetHeader>

      <SheetBody className="space-y-4">
        {blocked && (
          <InlineAlert tone="critical" title="This pro is blocked">
            They cannot go online or accept jobs. Unblocking restores access
            immediately.
          </InlineAlert>
        )}

        {rejected > 0 && (
          <InlineAlert
            tone="clock"
            title={`${rejected} document${rejected === 1 ? "" : "s"} rejected`}
          >
            They cannot be approved until every document is verified.
          </InlineAlert>
        )}

        {/* The four facts an operator opens a pro for, before any tab. */}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border">
          <SummaryTile
            label="Rating"
            value={
              pro.rating > 0 ? (
                <span className="flex items-center gap-1">
                  <IoStarOutline className="size-4 fill-star text-star" aria-hidden="true" />
                  {pro.rating.toFixed(1)}
                </span>
              ) : (
                "New"
              )
            }
            hint={`${pro.jobsCompleted} jobs completed`}
          />
          <SummaryTile
            label="Pending payout"
            value={formatCurrency(pro.pendingPayoutPaise)}
            hint={`${formatCurrency(pro.totalEarnedPaise)} earned all time`}
          />
          <SummaryTile
            label="Documents"
            value={`${verified} of ${pro.documents.length}`}
            hint={rejected > 0 ? `${rejected} rejected` : "verified"}
          />
          <SummaryTile
            label="Warnings"
            value={warnings.length}
            hint={
              penaltyTotal > 0
                ? `${formatCurrency(penaltyTotal)} in penalties`
                : "no penalties"
            }
          />
        </div>

        <Tabs defaultValue="profile">
          <TabsList>
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="payout">Payout</TabsTrigger>
            <TabsTrigger value="warnings">
              Warnings{warnings.length > 0 ? ` (${warnings.length})` : ""}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <DetailCard>
              <DetailList>
                <DetailRow
                  label="Phone"
                  value={
                    <a
                      href={`tel:${pro.phone.replace(/\s/g, "")}`}
                      className="tabular text-action hover:underline"
                    >
                      {pro.phone}
                    </a>
                  }
                />
                <DetailRow label="Services" value={pro.services.join(", ")} />
                <DetailRow
                  label={pro.areas.length > 1 ? "Areas" : "Area"}
                  value={pro.areas.join(", ")}
                />
                <DetailRow
                  label="Experience"
                  value={`${pro.experienceYears} years`}
                  tabular
                />
                <DetailRow label="About" value={pro.bio} stacked />
              </DetailList>
            </DetailCard>
          </TabsContent>

          <TabsContent value="documents">
            {/* The real scans, clickable through to the full-size viewer and a
                download. This was four grey `FileText` placeholders, so the
                one screen that shows a pro's whole record showed none of it. */}
            <div className="grid gap-3 sm:grid-cols-2">
              {pro.documents.map((doc) => (
                <DetailCard key={doc.type} title={DOCUMENT_TYPE_LABEL[doc.type]}>
                  <DocumentPreview
                    proId={pro.id}
                    proName={pro.name}
                    doc={doc}
                  />
                  <div className="mt-3">
                    <DocumentStatusBadge status={doc.status} />
                  </div>
                  {doc.rejectionReason && (
                    <p className="mt-2 text-caption text-critical-ink">
                      {doc.rejectionReason}
                    </p>
                  )}
                </DetailCard>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="payout">
            <DetailCard>
              <DetailList>
                <DetailRow
                  label="Earned all time"
                  value={formatCurrency(pro.totalEarnedPaise)}
                  tabular
                />
                <DetailRow
                  label="Pending payout"
                  value={formatCurrency(pro.pendingPayoutPaise)}
                  tabular
                />
                <DetailRow
                  label="Bank account"
                  value={`•••• ${pro.bankAccountLast4}`}
                  tabular
                />
                <DetailRow label="IFSC" value={pro.ifsc} tabular />
                <DetailRow
                  label="UPI"
                  value={pro.upiId ?? "Not set"}
                  tabular={pro.upiId !== null}
                />
              </DetailList>
              <p className="mt-3 border-t border-border-soft pt-3 text-caption text-ink-muted">
                Payouts reach this account once the pro withdraws from their
                CFC wallet and the transfer is sent.
              </p>
            </DetailCard>
          </TabsContent>

          <TabsContent value="warnings">
            {warnings.length === 0 ? (
              <EmptyState
                icon={<IoShieldCheckmarkOutline />}
                title="Clean record"
                description="No warnings or penalties have been issued to this pro."
              />
            ) : (
              <div className="divide-y divide-border-soft overflow-hidden rounded-card border border-border">
                {warnings.map((w) => (
                  <div key={w.id} className="p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="tabular text-caption text-ink-muted">
                        {formatDate(w.issuedAt)}
                      </span>
                      {w.penaltyPaise > 0 && (
                        <span className="tabular text-small font-medium text-critical-ink">
                          − {formatCurrency(w.penaltyPaise)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-small text-ink">{w.reason}</p>
                    <p className="mt-1 text-caption text-ink-faint">
                      Issued by {w.issuedBy}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </SheetBody>

      <div className="shrink-0 border-t border-border p-4">
        <BlockDialog
          pro={pro}
          blocked={blocked}
          onToggled={(next) => {
            setBlocked(next);
            const current = useProDetailResource.getState().entries[pro.id]?.data;
            if (current) {
              useProDetailResource.getState().set(pro.id, { ...current, blocked: next });
            }
          }}
        />
      </div>
    </>
  );
}

function SummaryTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
}) {
  return (
    <div className="bg-surface p-3">
      <p className="text-caption text-ink-muted">{label}</p>
      <p className="tabular mt-1 text-heading font-semibold text-ink">
        {value}
      </p>
      <p className="mt-px text-caption text-ink-faint">{hint}</p>
    </div>
  );
}

/**
 * Admin 15 — block or unblock.
 *
 * Blocking takes away someone's income, so it asks for a reason and says
 * plainly what happens. Unblocking is a single confirmation: restoring access
 * needs no justification.
 */
const BLOCK_REASONS = [
  "Repeated no-shows against accepted jobs.",
  "Customer complaint upheld after investigation.",
  "Documents found to be invalid on re-verification.",
  "Rating fell below the 2.5 threshold.",
];

function BlockDialog({
  pro,
  blocked,
  onToggled,
}: {
  pro: ProDetail;
  blocked: boolean;
  onToggled: (blocked: boolean) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) setReason("");
  }, [open]);

  const confirm = () => {
    setBusy(true);
    const call = blocked ? unblockPro(pro.id) : blockPro(pro.id, reason);
    void call
      .then((result) => {
        onToggled(result.blocked);
        toast.success(
          result.blocked
            ? `${pro.name} has been blocked`
            : `${pro.name} can accept jobs again`,
        );
        setOpen(false);
      })
      .catch((err: unknown) => {
        toast.error(
          err instanceof ApiError ? err.message : "Could not change that.",
        );
      })
      .finally(() => setBusy(false));
  };

  if (blocked) {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="secondary" className="w-full">
            <IoShieldCheckmarkOutline />
            Unblock {pro.name}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore access for {pro.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be able to go online and accept jobs immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="primary"
              disabled={busy}
              onClick={confirm}
            >
              Unblock
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="w-full">
          <IoBanOutline className="text-critical" />
          Block {pro.name}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Block {pro.name}?</DialogTitle>
          <DialogDescription>
            They are signed out immediately, cannot go online, and any job
            currently assigned to them returns to the queue. Pending payouts are
            unaffected.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {BLOCK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={cn(
                  "rounded-pill border px-3 py-1 text-left text-caption",
                  "transition-colors duration-fast",
                  reason === r
                    ? "border-action bg-action-subtle text-action-press"
                    : "border-border-strong text-ink-muted hover:bg-canvas",
                )}
              >
                {r.replace(/\.$/, "")}
              </button>
            ))}
          </div>
          <FormField label="Reason" required help="Kept on the audit trail.">
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="What happened, and what was verified"
            />
          </FormField>
        </div>

        <DialogFooter>
          <Button
            variant="critical"
            onClick={confirm}
            loading={busy}
            disabled={reason.trim() === ""}
          >
            Block this pro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ProManagementPage() {
  return (
    <Suspense fallback={<Skeleton className="h-block-lg rounded-card" />}>
      <ProManagementInner />
    </Suspense>
  );
}
