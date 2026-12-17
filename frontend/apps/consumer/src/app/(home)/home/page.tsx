'use client';

import { useEffect, useState } from 'react';
import { getBanners, getReviews } from '@cfc/mocks';
import type { Banner, Review } from '@cfc/types';
import { SnapScroller, Skeleton } from '@cfc/ui';
import { useCatalogue } from '../use-catalogue';
import { SiteFooter } from '../site-footer';
import { AppHeader } from '../app-header';
import { MobileHomeHeader } from '@/components/home/mobile-header';
import { BannerCarousel } from '@/components/banner-carousel';
import { PromoBanners } from '@/components/home/promo-banners';
import { CategoryGrid } from '@/components/home/category-grid';
import { SectionHeader } from '@/components/home/section-header';
import { ServiceCard } from '@/components/home/service-card';
import { WhyCfc } from '@/components/home/why-cfc';
import { JoinAsPro } from '@/components/home/join-as-pro';
import { Testimonials } from '@/components/home/testimonials';

/**
 * The home page — signed in or signed out, rebuilt to match the mobile app's
 * actual screen structure (2026-12): header → search → banner → browse
 * categories → top services → most booked → why CFC → join-as-pro →
 * testimonials → footer. One page for everyone, not two that have to be kept
 * in step — see `(home)/page.tsx`.
 *
 * The desktop header (`AppHeader`) and the mobile one (`MobileHomeHeader`)
 * are both rendered and shown/hidden by CSS at `cfc-md` (900px) — the same
 * breakpoint the shell already switches its tab bar on, see
 * `apps/consumer/tailwind.config.js`. Both already read `useSession()`
 * themselves and fall back to a guest form when signed out.
 */
export default function HomePage() {
  const { tiles, booked, serviceCount, loading } = useCatalogue(8);

  const [banners, setBanners] = useState<Banner[] | null>(null);
  const [reviews, setReviews] = useState<Review[] | null>(null);
  useEffect(() => {
    let live = true;
    getBanners().then((b) => live && setBanners(b)).catch(() => live && setBanners([]));
    getReviews(6).then((r) => live && setReviews(r)).catch(() => live && setReviews([]));
    return () => {
      live = false;
    };
  }, []);

  const topServices = booked.slice(0, 2);
  const mostBooked = booked.slice(2);

  return (
    <div className="cfc-page">
      <a className="skip" href="#main">Skip to content</a>

      <div className="hidden cfc-md:block">
        <AppHeader />
      </div>
      <MobileHomeHeader />

      <main id="main" className="mx-auto w-full max-w-wrap px-4 py-6 md:px-6">
        {/* Banner — the admin's own banners once there are any; mobile's
            real marketing set in the meantime, same as the app shows today. */}
        <section>
          {banners === null ? (
            <Skeleton className="aspect-banner rounded-card" />
          ) : banners.length > 0 ? (
            <BannerCarousel banners={banners} />
          ) : (
            <PromoBanners />
          )}
        </section>

        {/* Browse Categories */}
        <section className="mt-8">
          <SectionHeader title="Browse Categories" seeAllHref="/categories" seeAllCount={serviceCount} />
          {loading ? (
            <div className="grid grid-cols-4 gap-2 cfc-md:grid-cols-6 sm:gap-3">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="aspect-tile rounded-card" />
              ))}
            </div>
          ) : (
            <CategoryGrid tiles={tiles} />
          )}
        </section>

        {/* Top Services Near You — 2-up, not scrolling. Mobile shows only the
            SECOND card's footer as the inline duration+pill row; the first is
            a plain price line — this is the reference's own choice, not a
            rule about position. */}
        {topServices.length > 0 && (
          <section className="mt-8">
            <SectionHeader title="Top Services Near You" seeAllHref="/categories" />
            <div className="grid grid-cols-2 gap-3">
              {topServices.map((s, i) => (
                <ServiceCard
                  key={s.id}
                  name={s.name}
                  icon={s.icon}
                  iconTint={i === 0 ? "blue" : "teal"}
                  rating={s.rating}
                  priceLabel={s.priceLabel}
                  durationLabel={s.durationLabel}
                  href={s.href}
                  footer={i === 1 ? "inlineAction" : "price"}
                />
              ))}
            </div>
          </section>
        )}

        {/* Most Booked — horizontal scroll strip on mobile, grid on desktop.
            Every card here gets the price line plus a full-width stacked
            Book Now button — a narrower strip card has no room for the
            inline pill the Top Services row uses. */}
        {mostBooked.length > 0 && (
          <section className="mt-8">
            <SectionHeader title="Most Booked" seeAllHref="/categories" />
            <SnapScroller columns={4} itemWidth="service" aria-label="Most booked services">
              {mostBooked.map((s, i) => (
                <ServiceCard
                  key={s.id}
                  name={s.name}
                  icon={s.icon}
                  iconTint={i % 2 === 0 ? "blue" : "teal"}
                  rating={s.rating}
                  priceLabel={s.priceLabel}
                  durationLabel={s.durationLabel}
                  bookingLabel={s.bookingLabel}
                  href={s.href}
                  footer="priceAndAction"
                />
              ))}
            </SnapScroller>
          </section>
        )}

        <WhyCfc />
        <JoinAsPro />
        {reviews !== null && reviews.length > 0 && <Testimonials reviews={reviews} />}
      </main>

      <SiteFooter tiles={tiles} />
    </div>
  );
}
