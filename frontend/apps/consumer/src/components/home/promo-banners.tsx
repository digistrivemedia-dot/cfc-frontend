"use client";

import * as React from "react";
import Image from "next/image";

/**
 * The home screen's promotional strip, ported directly from the mobile app's
 * `BannerCarousel` — same eight images, same headlines and captions
 * (`src/data/banners.ts` in the mobile repo). There are currently zero real
 * banners in the admin's own collection (`getBanners()` returns `[]`), so
 * this is what actually fills the slot the design calls for rather than
 * leaving it empty; swap to the real admin-managed banners once some exist.
 *
 * Auto-advances on a timer, no dots or arrows — matching mobile exactly,
 * which carries neither.
 */
const BANNERS = [
  {
    id: "first-booking",
    image: "/banners/first-booking.jpg",
    headline: "Up to 20% OFF",
    caption: "On your first booking · Code FIRST20",
  },
  {
    id: "ac-service",
    image: "/banners/ac-service.jpg",
    headline: "AC Service from ₹499",
    caption: "Gas refill, deep clean, 30-day warranty",
  },
  {
    id: "deep-cleaning",
    image: "/banners/deep-cleaning.jpg",
    headline: "Deep Cleaning from ₹1499",
    caption: "Trained crew, eco-friendly products",
  },
  {
    id: "nurse-care",
    image: "/banners/nurse-care.jpg",
    headline: "Nurse Care at Home",
    caption: "Trained carers, 12-hour shifts",
  },
  {
    id: "salon",
    image: "/banners/salon.jpg",
    headline: "Salon at Home",
    caption: "Beauty and grooming at your doorstep",
  },
  {
    id: "electrical",
    image: "/banners/electrical.jpg",
    headline: "Electrical from ₹249",
    caption: "Certified electricians, same-day visits",
  },
  {
    id: "painting",
    image: "/banners/painting.jpg",
    headline: "Painting from ₹1999",
    caption: "Premium finish, surface prep included",
  },
  {
    id: "pest-control",
    image: "/banners/pest-control.jpg",
    headline: "Pest Control",
    caption: "Safe treatment, lasting results",
  },
] as const;

const INTERVAL_MS = 4000;

export function PromoBanners() {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % BANNERS.length);
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused]);

  return (
    <div
      className="relative aspect-banner overflow-hidden rounded-card"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {BANNERS.map((banner, i) => (
        <div
          key={banner.id}
          className="absolute inset-0 transition-opacity duration-carousel"
          style={{ opacity: i === index ? 1 : 0 }}
          aria-hidden={i === index ? undefined : true}
        >
          <Image
            src={banner.image}
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, 900px"
            priority={i === 0}
            className="object-cover"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-2/3"
            style={{
              background: "linear-gradient(to top, rgba(1,23,62,0.72), transparent 58%)",
            }}
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 md:p-6">
            <p
              className="text-heading font-extrabold tracking-tight text-on-action md:text-title"
              style={{ textShadow: "0 1px 6px rgba(1,23,62,0.85)" }}
            >
              {banner.headline}
            </p>
            <p
              className="mt-1 text-caption text-on-action"
              style={{ textShadow: "0 1px 5px rgba(1,23,62,0.85)" }}
            >
              {banner.caption}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
