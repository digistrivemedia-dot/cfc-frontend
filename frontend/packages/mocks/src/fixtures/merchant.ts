import type {
  MaterialRequestDetail,
  MerchantCategory,
  MerchantProfile,
} from "@cfc/types";

/**
 * Merchant fixtures.
 *
 * One signed-in shop — an electrical and hardware supplier in Trichy — and the
 * material requests sitting in its queue, as **this shop** sees them. The set
 * covers the shapes a screen built only against the happy path gets wrong: a
 * request where every line is still open, one where another shop has already
 * taken part of it, and one this shop only partly claimed.
 */

const HOUR = 60 * 60 * 1000;

/** Fixed clock so timestamps read the same on every render. */
const NOW = new Date("2026-10-13T09:30:00.000Z").getTime();

const at = (offsetMs: number): string =>
  new Date(NOW + offsetMs).toISOString();

export const merchantCategories: MerchantCategory[] = [
  { id: "cat-electrical", name: "Electrical" },
  { id: "cat-plumbing", name: "Plumbing" },
  { id: "cat-hardware", name: "General hardware" },
  { id: "cat-paint", name: "Paint & finishes" },
  { id: "cat-sanitary", name: "Sanitary ware" },
];

export const merchantProfile: MerchantProfile = {
  id: "mer-1",
  shopName: "Sri Balaji Electricals & Hardware",
  ownerName: "Ramesh Kumar",
  phone: "9791964797",
  addressLine: "14, Big Bazaar Street",
  area: "Thillai Nagar",
  city: "Tiruchirappalli",
  pincode: "620018",
  categories: [
    merchantCategories[0]!,
    merchantCategories[2]!,
    merchantCategories[1]!,
  ],
  openTime: "09:00",
  closeTime: "20:30",
  status: "approved",
  acceptingRequests: true,
};

export const materialRequests: MaterialRequestDetail[] = [
  {
    id: "mr-1",
    jobRef: "CFC10248",
    serviceName: "Electrical — Distribution board replacement",
    area: "Thillai Nagar",
    proName: "Imran Khan",
    lineCount: 3,
    status: "pending",
    receivedAt: at(-8 * 60 * 1000),
    proNotes:
      "Main board is overloaded. Need an 8-way board, two 32A MCBs and wire for re-termination. Customer is at home until 6pm.",
    lines: [
      {
        id: "mrl-1",
        description: "8-way distribution board",
        quantity: 1,
        unit: "nos",
        costPaise: 240000,
        claim: "open",
        merchantCostPaise: null,
        readyAt: null,
        collectedAt: null,
      },
      {
        id: "mrl-2",
        description: "32A MCB",
        quantity: 2,
        unit: "nos",
        costPaise: 96000,
        claim: "open",
        merchantCostPaise: null,
        readyAt: null,
        collectedAt: null,
      },
      {
        id: "mrl-3",
        description: "2.5mm copper wire",
        quantity: 12,
        unit: "m",
        costPaise: 54000,
        claim: "open",
        merchantCostPaise: null,
        readyAt: null,
        collectedAt: null,
      },
    ],
  },
  {
    id: "mr-2",
    jobRef: "CFC10251",
    serviceName: "Plumbing — Bathroom tap replacement",
    area: "Srirangam",
    proName: "Vignesh R",
    lineCount: 2,
    status: "pending",
    receivedAt: at(-22 * 60 * 1000),
    proNotes: "Both taps are seized. Customer prefers chrome finish.",
    lines: [
      {
        id: "mrl-4",
        description: "Chrome pillar tap",
        quantity: 2,
        unit: "nos",
        costPaise: 130000,
        // Another shop in the area already claimed this line — it stays
        // visible, struck through, so a shop knows not to bother pricing it.
        claim: "other",
        merchantCostPaise: null,
        readyAt: null,
        collectedAt: null,
      },
      {
        id: "mrl-5",
        description: "PTFE thread seal tape",
        quantity: 2,
        unit: "nos",
        costPaise: 4000,
        claim: "open",
        merchantCostPaise: null,
        readyAt: null,
        collectedAt: null,
      },
    ],
  },
  {
    id: "mr-3",
    jobRef: "CFC10239",
    serviceName: "Electrical — Ceiling fan installation",
    area: "Woraiyur",
    proName: "Imran Khan",
    lineCount: 2,
    status: "accepted",
    receivedAt: at(-3 * HOUR),
    proNotes: "Two fans, customer has already bought the regulators.",
    lines: [
      {
        id: "mrl-6",
        description: "Ceiling fan down rod, 12 inch",
        quantity: 2,
        unit: "nos",
        costPaise: 36000,
        claim: "you",
        merchantCostPaise: 36000,
        readyAt: null,
        collectedAt: null,
      },
      {
        id: "mrl-7",
        description: "Fan hook clamp",
        quantity: 2,
        unit: "nos",
        costPaise: 18000,
        claim: "you",
        merchantCostPaise: 18000,
        readyAt: null,
        collectedAt: null,
      },
    ],
  },
  {
    id: "mr-4",
    jobRef: "CFC10233",
    serviceName: "Electrical — Wiring repair",
    area: "K K Nagar",
    proName: "Suresh M",
    lineCount: 3,
    status: "accepted",
    receivedAt: at(-5 * HOUR),
    proNotes: "Short in the kitchen circuit. Needs rewiring from the junction.",
    lines: [
      {
        id: "mrl-8",
        description: "1.5mm copper wire",
        quantity: 20,
        unit: "m",
        costPaise: 70000,
        claim: "you",
        merchantCostPaise: 74000,
        readyAt: null,
        collectedAt: null,
      },
      {
        id: "mrl-9",
        description: "Junction box, 4 way",
        quantity: 1,
        unit: "nos",
        costPaise: 22000,
        claim: "you",
        merchantCostPaise: 22000,
        readyAt: null,
        collectedAt: null,
      },
      {
        id: "mrl-10",
        description: "Heat shrink sleeve, 6mm",
        quantity: 5,
        unit: "nos",
        costPaise: 9000,
        // This shop did not claim it, and nobody else has either yet.
        claim: "open",
        merchantCostPaise: null,
        readyAt: null,
        collectedAt: null,
      },
    ],
  },
  {
    id: "mr-5",
    jobRef: "CFC10227",
    serviceName: "Plumbing — Pipe leak repair",
    area: "Thillai Nagar",
    proName: "Vignesh R",
    lineCount: 2,
    status: "ready",
    receivedAt: at(-7 * HOUR),
    proNotes: "Leak at the riser joint on the first floor.",
    lines: [
      {
        id: "mrl-11",
        description: "CPVC pipe, 1 inch",
        quantity: 3,
        unit: "m",
        costPaise: 45000,
        claim: "you",
        merchantCostPaise: 45000,
        readyAt: at(-40 * 60 * 1000),
        collectedAt: null,
      },
      {
        id: "mrl-12",
        description: "CPVC elbow, 1 inch",
        quantity: 4,
        unit: "nos",
        costPaise: 12000,
        claim: "you",
        merchantCostPaise: 12000,
        readyAt: at(-40 * 60 * 1000),
        collectedAt: null,
      },
    ],
  },
  {
    id: "mr-6",
    jobRef: "CFC10219",
    serviceName: "Electrical — Switchboard repair",
    area: "Srirangam",
    proName: "Suresh M",
    lineCount: 2,
    status: "collected",
    receivedAt: at(-26 * HOUR),
    proNotes: "Replaced modular plates and two sockets.",
    lines: [
      {
        id: "mrl-13",
        description: "Modular switch plate, 8 module",
        quantity: 2,
        unit: "nos",
        costPaise: 64000,
        claim: "you",
        merchantCostPaise: 64000,
        readyAt: at(-23 * HOUR),
        collectedAt: at(-4 * HOUR),
      },
      {
        id: "mrl-14",
        description: "6A modular socket",
        quantity: 4,
        unit: "nos",
        costPaise: 32000,
        claim: "you",
        merchantCostPaise: 30000,
        readyAt: at(-23 * HOUR),
        collectedAt: at(-4 * HOUR),
      },
    ],
  },
];
