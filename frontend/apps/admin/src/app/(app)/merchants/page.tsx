"use client";

import * as React from "react";
import { IoAddOutline, IoStorefrontOutline, IoWarningOutline } from "react-icons/io5";
import { createMerchant, setMerchantStatus } from "@cfc/mocks";
import {
  useMerchantCategoriesResource,
  useMerchantsResource,
} from "@/stores/merchants-store";
import type { MerchantCreateInput, MerchantListItem } from "@cfc/types";
import { MERCHANT_APPROVAL_STATUS_LABEL } from "@cfc/types";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterMultiSelect,
  FormField,
  Input,
  NoResultsState,
  PageHeader,
  Skeleton,
  Switch,
  toast,
} from "@cfc/ui";

/**
 * Merchants — the material suppliers a pro collects from once a customer
 * accepts a quotation.
 *
 * There is no self-service registration: a shop joins by an admin adding it
 * here, already vetted by phone or in person, and it can sign in and receive
 * requests from the moment it is created. The only thing this screen changes
 * afterwards is whether a shop is suspended.
 */

export default function MerchantsPage() {
  const { data: rows, status, ensure, set: setRows } = useMerchantsResource();
  const [search, setSearch] = React.useState("");
  const error = status === "error" ? "Could not load." : null;

  const load = React.useCallback(() => {
    void ensure();
  }, [ensure]);

  React.useEffect(() => load(), [load]);

  const visible = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows ?? [];
    return (rows ?? []).filter(
      (m) =>
        m.shopName.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.area.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const upsert = (m: MerchantListItem) => {
    const current = useMerchantsResource.getState().data;
    if (!current) {
      setRows([m]);
      return;
    }
    setRows(
      current.some((x) => x.id === m.id)
        ? current.map((x) => (x.id === m.id ? m : x))
        : [m, ...current],
    );
  };

  const toggleStatus = async (m: MerchantListItem) => {
    const next = m.status === "approved" ? "suspended" : "approved";
    try {
      upsert(await setMerchantStatus(m.id, next));
      toast.success(
        next === "approved" ? `${m.shopName} reinstated` : `${m.shopName} suspended`,
      );
    } catch {
      toast.error("Could not update that shop.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Merchants"
        description="Material suppliers a pro collects from. Added here, never self-registered."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-ink-muted">
          A new shop can sign in the moment it is added.
        </p>
        <MerchantDialog onSaved={upsert} />
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by shop, phone or area"
          searchLabel="Search merchants"
          activeCount={0}
          onClearAll={() => setSearch("")}
          resultLabel={rows ? `${visible.length} of ${rows.length}` : undefined}
        />

        {error ? (
          <ErrorState
            icon={<IoWarningOutline />}
            title="Merchants could not load"
            action={{ label: "Try again", onClick: load }}
          />
        ) : !rows ? (
          <div className="divide-y divide-border-soft">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-3 p-4">
                <Skeleton className="size-avatar shrink-0 rounded-control" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-line-lg" />
                  <Skeleton className="h-3 w-full max-w-line-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          search ? (
            <NoResultsState onClearFilters={() => setSearch("")} />
          ) : (
            <EmptyState
              icon={<IoStorefrontOutline />}
              title="No merchants yet"
              description="Add a shop so pros can collect materials for an accepted quotation."
            />
          )
        ) : (
          <ul className="divide-y divide-border-soft">
            {visible.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center gap-4 p-4 transition-colors duration-fast hover:bg-canvas"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-small font-medium text-ink">
                      {m.shopName}
                    </span>
                    <Badge tone={m.status === "approved" ? "live" : "critical"}>
                      {MERCHANT_APPROVAL_STATUS_LABEL[m.status]}
                    </Badge>
                    {!m.acceptingRequests && (
                      <Badge tone="neutral" dot="hollow">
                        Paused new requests
                      </Badge>
                    )}
                  </span>
                  <span className="mt-px block text-caption text-ink-muted">
                    {m.ownerName} · +91 {m.phone} · {m.area}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-caption font-medium text-ink-muted">
                    {m.status === "approved" ? "Active" : "Suspended"}
                  </span>
                  <Switch
                    checked={m.status === "approved"}
                    onCheckedChange={() => void toggleStatus(m)}
                    aria-label={`${m.shopName} is ${m.status === "approved" ? "active" : "suspended"}`}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function MerchantDialog({
  onSaved,
}: {
  onSaved: (m: MerchantListItem) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const { data: categoriesData, ensure: ensureCategories } = useMerchantCategoriesResource();
  const categories = categoriesData ?? [];
  const [shopName, setShopName] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [addressLine, setAddressLine] = React.useState("");
  const [area, setArea] = React.useState("");
  const [city, setCity] = React.useState("");
  const [pincode, setPincode] = React.useState("");
  const [categoryIds, setCategoryIds] = React.useState<string[]>([]);
  const [openTime, setOpenTime] = React.useState("09:00");
  const [closeTime, setCloseTime] = React.useState("20:00");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    void ensureCategories();
    setShopName("");
    setOwnerName("");
    setPhone("");
    setAddressLine("");
    setArea("");
    setCity("");
    setPincode("");
    setCategoryIds([]);
    setOpenTime("09:00");
    setCloseTime("20:00");
  }, [open, ensureCategories]);

  const canSave =
    shopName.trim() !== "" &&
    ownerName.trim() !== "" &&
    phone.trim().length === 10 &&
    addressLine.trim() !== "" &&
    area.trim() !== "" &&
    city.trim() !== "" &&
    pincode.trim() !== "";

  const save = async () => {
    setBusy(true);
    const input: MerchantCreateInput = {
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      phone: phone.trim(),
      addressLine: addressLine.trim(),
      area: area.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      categoryIds,
      openTime,
      closeTime,
    };
    try {
      onSaved(await createMerchant(input));
      toast.success(`${input.shopName} added`);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add that shop.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary">
          <IoAddOutline />
          Add merchant
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a merchant</DialogTitle>
          <DialogDescription>
            Created already active — it can sign in and receive requests right
            away.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Shop name" required>
              <Input value={shopName} onChange={(e) => setShopName(e.target.value)} />
            </FormField>
            <FormField label="Owner name" required>
              <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
            </FormField>
          </div>

          <FormField label="Phone" required help="The number this shop signs in with.">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-touch items-center rounded-md border border-border px-3 text-small text-ink-muted">
                +91
              </span>
              <Input
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                className="flex-1"
              />
            </div>
          </FormField>

          <FormField label="Address" required>
            <Input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Area" required>
              <Input value={area} onChange={(e) => setArea(e.target.value)} />
            </FormField>
            <FormField label="City" required>
              <Input value={city} onChange={(e) => setCity(e.target.value)} />
            </FormField>
            <FormField label="Pincode" required>
              <Input value={pincode} onChange={(e) => setPincode(e.target.value)} />
            </FormField>
          </div>

          <FormField label="Supplies">
            <FilterMultiSelect
              label="Categories"
              values={categoryIds}
              onChange={setCategoryIds}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              className="w-full justify-between"
            />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Opens">
              <Input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
            </FormField>
            <FormField label="Closes">
              <Input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
            </FormField>
          </div>
        </div>

        <DialogFooter>
          <Button variant="primary" onClick={() => void save()} disabled={!canSave || busy}>
            Add merchant
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
