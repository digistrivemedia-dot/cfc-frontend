import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { MaterialRequestDetail, MerchantProfile } from "@cfc/types";

/**
 * The invoice a shop downloads for one completed request.
 *
 * Generated entirely client-side — everything it needs (the request, the
 * shop's own profile with its logo/QR) is already loaded on the page, so
 * there is no backend endpoint or round trip to wait on.
 *
 * ponytail: amounts are written as "Rs. 1,234.00" rather than with the ₹
 * symbol. jsPDF's built-in fonts (Helvetica/Times/Courier) have no glyph for
 * U+20B9 and render it as a blank box; fixing that needs an embedded
 * Unicode-capable font, which is more than this needs today.
 */

function rupees(paise: number): string {
  // The shared formatter renders the ₹ symbol, which jsPDF's built-in fonts
  // have no glyph for (see the ponytail note above); this PDF-only path
  // needs "Rs." instead.
  // eslint-disable-next-line no-restricted-syntax
  return `Rs. ${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "+919876543210" reads as "+91 98765 43210". */
function displayPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return e164;
}

function addressLine(profile: MerchantProfile): string {
  return `${profile.addressLine}, ${profile.area}, ${profile.city} - ${profile.pincode}`;
}

/** Fetches an already-uploaded image and inlines it as a data URL for `addImage`. */
async function toDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    // A broken or unreachable image must not block the invoice — it just
    // renders without it, the same way the logo and QR are both optional.
    return null;
  }
}

/**
 * Builds the invoice and returns the `jsPDF` document without saving it —
 * shared by `downloadInvoicePdf` and the request-detail page's preview,
 * which needs the same document rendered to an on-screen blob URL rather
 * than written straight to disk.
 */
export async function buildInvoicePdf(
  request: MaterialRequestDetail,
  profile: MerchantProfile,
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  let y = 48;

  const logoDataUrl = profile.logoUrl ? await toDataUrl(profile.logoUrl) : null;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, marginX, y, 56, 56);
  }

  const textX = logoDataUrl ? marginX + 72 : marginX;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(profile.shopName, textX, y + 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(addressLine(profile), textX, y + 32);
  doc.text(`Phone: ${displayPhone(profile.phone)}`, textX, y + 46);

  y += 90;
  doc.setDrawColor(200);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 24;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Invoice", marginX, y);
  y += 20;

  const myLines = request.lines.filter((l) => l.claim === "you");
  const completedAt = myLines.reduce<string | null>((latest, l) => {
    if (!l.collectedAt) return latest;
    return latest === null || l.collectedAt > latest ? l.collectedAt : latest;
  }, null);

  const metaRows: [string, string][] = [
    ["Booking ID", request.bookingId],
    ["Job reference", request.jobRef],
    ["Customer", `${request.customerName} (${request.customerId})`],
    ["Professional", request.proName],
    [
      "Completed on",
      completedAt
        ? new Date(completedAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "—",
    ],
  ];

  doc.setFontSize(10);
  for (const [label, value] of metaRows) {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, marginX, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, marginX + 110, y);
    y += 16;
  }
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [["Description", "Qty", "Unit", "Unit price", "Amount"]],
    body: myLines.map((l) => [
      l.description,
      String(l.quantity),
      l.unit,
      rupees(l.merchantCostPaise ?? 0),
      rupees(l.quantity * (l.merchantCostPaise ?? 0)),
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [40, 40, 40] },
    columnStyles: {
      1: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
  });

  const finalY = (
    doc as unknown as { lastAutoTable: { finalY: number } }
  ).lastAutoTable.finalY;

  const total = myLines.reduce(
    (sum, l) => sum + l.quantity * (l.merchantCostPaise ?? 0),
    0,
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Total: ${rupees(total)}`, pageWidth - marginX, finalY + 24, {
    align: "right",
  });

  // Footer: payment QR (optional) and the address again, so a printed copy
  // still carries it even if the page gets cut at the table.
  const qrDataUrl = profile.qrCodeUrl ? await toDataUrl(profile.qrCodeUrl) : null;
  const pageHeight = doc.internal.pageSize.getHeight();
  const footerY = Math.max(finalY + 60, pageHeight - 140);

  doc.setDrawColor(200);
  doc.line(marginX, footerY - 16, pageWidth - marginX, footerY - 16);

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, marginX, footerY, 90, 90);
  }

  const footerTextX = qrDataUrl ? marginX + 110 : marginX;
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text(profile.shopName, footerTextX, footerY + 14);
  doc.setFont("helvetica", "normal");
  doc.text(addressLine(profile), footerTextX, footerY + 28);
  doc.text(`Phone: ${displayPhone(profile.phone)}`, footerTextX, footerY + 42);
  if (qrDataUrl) {
    doc.text("Scan to pay", footerTextX, footerY + 56);
  }

  return doc;
}

export async function downloadInvoicePdf(
  request: MaterialRequestDetail,
  profile: MerchantProfile,
): Promise<void> {
  const doc = await buildInvoicePdf(request, profile);
  doc.save(`invoice-${request.jobRef}.pdf`);
}
