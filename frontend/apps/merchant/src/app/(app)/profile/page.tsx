"use client";

import * as React from "react";
import { IoTimeOutline, IoLocationOutline, IoCallOutline, IoStorefrontOutline } from "react-icons/io5";
import type { MerchantProfile } from "@cfc/types";
import { MERCHANT_APPROVAL_STATUS_LABEL } from "@cfc/types";
import { Badge, Button, Checkbox, FormField, Input, Skeleton, Switch, toast } from "@cfc/ui";
import { updateMerchantProfile, uploadMerchantLogo, uploadMerchantQrCode } from "@cfc/mocks";
import { useCategoriesResource, useProfileResource } from "@/stores/profile-store";

/**
 * Shop profile (screen 1 of the pair; registration is the other).
 *
 * Used to be read-mostly, with only the "Accepting requests" switch left to
 * the shop. The client asked for phone, address, hours and the categories
 * supplied to be the shop's own to correct, plus a logo and a payment QR for
 * invoices — both optional, both plain uploaded images.
 */

/** "+919876543210" reads as "+91 98765 43210" — the number is stored WITH the
 * country code, so prefixing another "+91" on top (the old display) doubled
 * it. */
function displayPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return e164;
}

/** The raw 10-digit number, for an edit field — `updateMerchantProfile` adds
 * the +91 back server-side via `normalisePhone`. */
function rawPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
}

interface DetailsForm {
  phone: string;
  addressLine: string;
  area: string;
  city: string;
  pincode: string;
  openTime: string;
  closeTime: string;
}

function formFrom(profile: MerchantProfile): DetailsForm {
  return {
    phone: rawPhone(profile.phone),
    addressLine: profile.addressLine,
    area: profile.area,
    city: profile.city,
    pincode: profile.pincode,
    openTime: profile.openTime,
    closeTime: profile.closeTime,
  };
}

export default function ProfilePage() {
  const { data: profile, ensure: ensureProfile, set: setProfile } = useProfileResource();
  const { data: categories, ensure: ensureCategories } = useCategoriesResource();
  const [isBusy, setBusy] = React.useState(false);

  const [isEditing, setEditing] = React.useState(false);
  const [form, setForm] = React.useState<DetailsForm | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = React.useState<Set<string>>(
    new Set(),
  );

  React.useEffect(() => {
    void ensureProfile();
    void ensureCategories();
  }, [ensureProfile, ensureCategories]);

  const startEditing = () => {
    if (!profile) return;
    setForm(formFrom(profile));
    setSelectedCategoryIds(new Set(profile.categories.map((c) => c.id)));
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setForm(null);
  };

  const patch = async (next: Partial<MerchantProfile>, message: string) => {
    setBusy(true);
    try {
      setProfile(await updateMerchantProfile(next));
      toast.success(message);
    } catch {
      toast.error("Could not save that change.");
    } finally {
      setBusy(false);
    }
  };

  const saveDetails = async () => {
    if (!form) return;
    if (selectedCategoryIds.size === 0) {
      toast.error("Choose at least one category you supply.");
      return;
    }
    setBusy(true);
    try {
      const next = await updateMerchantProfile({
        phone: form.phone,
        addressLine: form.addressLine,
        area: form.area,
        city: form.city,
        pincode: form.pincode,
        openTime: form.openTime,
        closeTime: form.closeTime,
        categoryIds: [...selectedCategoryIds],
      });
      setProfile(next);
      setEditing(false);
      setForm(null);
      toast.success("Shop details updated.");
    } catch {
      toast.error("Could not save those details.");
    } finally {
      setBusy(false);
    }
  };

  const onUploadLogo = async (file: File) => {
    setBusy(true);
    try {
      const { logoUrl } = await uploadMerchantLogo(file);
      // Read the freshest cached value at merge time, not the `profile`
      // closed over when this handler started — something else could
      // have updated the cache during the `await`.
      const current = useProfileResource.getState().data;
      if (current) setProfile({ ...current, logoUrl });
      toast.success("Logo updated.");
    } catch {
      toast.error("Could not upload that image.");
    } finally {
      setBusy(false);
    }
  };

  const onUploadQrCode = async (file: File) => {
    setBusy(true);
    try {
      const { qrCodeUrl } = await uploadMerchantQrCode(file);
      const current = useProfileResource.getState().data;
      if (current) setProfile({ ...current, qrCodeUrl });
      toast.success("Payment QR updated.");
    } catch {
      toast.error("Could not upload that image.");
    } finally {
      setBusy(false);
    }
  };

  if (!profile || categories === null) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-line-md" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Shop Profile
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Your phone, address, hours and the materials you supply are yours to
          keep up to date.
        </p>
      </header>

      <section className="rounded-lg border border-border bg-surface p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg bg-action-subtle text-action">
            <IoStorefrontOutline className="size-5" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-ink">
                {profile.shopName}
              </h2>
              <Badge tone={profile.status === "approved" ? "live" : "clock"}>
                {MERCHANT_APPROVAL_STATUS_LABEL[profile.status]}
              </Badge>
            </div>
            <p className="mt-px text-sm text-ink-muted">{profile.ownerName}</p>
          </div>

          {!isEditing && (
            <Button variant="secondary" size="sm" onClick={startEditing}>
              Edit
            </Button>
          )}
        </div>

        {isEditing && form ? (
          <div className="mt-5 space-y-3">
            <FormField label="Phone" htmlFor="phone" help="Also your sign-in number.">
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) =>
                  setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })
                }
                inputMode="numeric"
                icon={<IoCallOutline className="size-4" aria-hidden="true" />}
              />
            </FormField>

            <FormField label="Address" htmlFor="addressLine">
              <Input
                id="addressLine"
                value={form.addressLine}
                onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
                icon={<IoLocationOutline className="size-4" aria-hidden="true" />}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Area" htmlFor="area">
                <Input
                  id="area"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                />
              </FormField>
              <FormField label="City" htmlFor="city">
                <Input
                  id="city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </FormField>
              <FormField label="Pincode" htmlFor="pincode">
                <Input
                  id="pincode"
                  value={form.pincode}
                  onChange={(e) =>
                    setForm({ ...form, pincode: e.target.value.replace(/\D/g, "") })
                  }
                  inputMode="numeric"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Opens" htmlFor="openTime">
                <Input
                  id="openTime"
                  type="time"
                  value={form.openTime}
                  onChange={(e) => setForm({ ...form, openTime: e.target.value })}
                  icon={<IoTimeOutline className="size-4" aria-hidden="true" />}
                />
              </FormField>
              <FormField label="Closes" htmlFor="closeTime">
                <Input
                  id="closeTime"
                  type="time"
                  value={form.closeTime}
                  onChange={(e) => setForm({ ...form, closeTime: e.target.value })}
                  icon={<IoTimeOutline className="size-4" aria-hidden="true" />}
                />
              </FormField>
            </div>

            <div>
              <p className="text-sm font-medium text-ink">Materials you supply</p>
              <p className="mt-px text-sm text-ink-muted">
                Requests are matched against these categories.
              </p>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {categories.map((category) => (
                  <li key={category.id}>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <Checkbox
                        checked={selectedCategoryIds.has(category.id)}
                        onCheckedChange={(checked) => {
                          setSelectedCategoryIds((prev) => {
                            const next = new Set(prev);
                            if (checked === true) next.add(category.id);
                            else next.delete(category.id);
                            return next;
                          });
                        }}
                      />
                      {category.name}
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" disabled={isBusy} onClick={cancelEditing}>
                Cancel
              </Button>
              <Button disabled={isBusy} onClick={() => void saveDetails()}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <>
            <dl className="mt-5 space-y-3 text-sm">
              <Row icon={IoCallOutline} label="Phone">
                {displayPhone(profile.phone)}
              </Row>
              <Row icon={IoLocationOutline} label="Address">
                {profile.addressLine}, {profile.area}, {profile.city} —{" "}
                {profile.pincode}
              </Row>
              <Row icon={IoTimeOutline} label="Hours">
                {profile.openTime} – {profile.closeTime}
              </Row>
            </dl>

            <div className="mt-5 border-t border-border pt-5">
              <h3 className="text-sm font-medium text-ink">Materials you supply</h3>
              <p className="mt-1 text-sm text-ink-muted">
                Requests are matched against these categories.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {profile.categories.map((category) => (
                  <li key={category.id}>
                    <Badge tone="neutral">{category.name}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ImageUploadCard
          title="Shop logo"
          caption="Optional — shown at the top of your invoices."
          imageUrl={profile.logoUrl}
          disabled={isBusy}
          onUpload={onUploadLogo}
        />
        <ImageUploadCard
          title="Payment QR code"
          caption="Optional — a photo of your existing UPI or payment QR, shown on your invoices."
          imageUrl={profile.qrCodeUrl}
          disabled={isBusy}
          onUpload={onUploadQrCode}
        />
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <ToggleRow
          label="Accepting requests"
          caption="Turn off while stock-taking. You stop receiving new requests."
          checked={profile.acceptingRequests}
          disabled={isBusy}
          onChange={(value) =>
            void patch(
              { acceptingRequests: value },
              value ? "Accepting requests." : "Paused new requests.",
            )
          }
        />
      </section>
    </div>
  );
}

function ImageUploadCard({
  title,
  caption,
  imageUrl,
  disabled,
  onUpload,
}: {
  title: string;
  caption: string;
  imageUrl: string | null;
  disabled: boolean;
  onUpload: (file: File) => void | Promise<void>;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h3 className="text-sm font-medium text-ink">{title}</h3>
      <p className="mt-1 text-sm text-ink-muted">{caption}</p>

      <div className="mt-3 flex items-center gap-3">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a shop-uploaded file, not a Next-optimizable static asset.
          <img
            src={imageUrl}
            alt={title}
            className="size-16 shrink-0 rounded-md border border-border object-contain"
          />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-md border border-dashed border-border text-xs text-ink-faint">
            None yet
          </span>
        )}

        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          {imageUrl ? "Replace" : "Upload"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onUpload(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof IoCallOutline;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon
        className="mt-px size-4 shrink-0 text-ink-faint"
        aria-hidden="true"
      />
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0 text-ink-muted">{children}</dd>
    </div>
  );
}

function ToggleRow({
  label,
  caption,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  caption: string;
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-4 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="mt-px text-sm text-ink-muted">{caption}</p>
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={label}
      />
    </div>
  );
}
