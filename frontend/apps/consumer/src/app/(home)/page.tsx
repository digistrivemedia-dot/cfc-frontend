import HomePage from './home/page';

/**
 * The front door, for everyone.
 *
 * Used to switch between a signed-out marketing page (its own hero, offer
 * strip, "how it works", FAQ and cities list — none of which exist in the
 * mobile app) and this one. The two were asked to look the same, and the
 * marketing page's unique sections don't exist on mobile at all, so there is
 * no second page to switch to any more: everyone gets the page built to
 * match the mobile app's home screen. `MobileHomeHeader` and `BottomTabBar`
 * already read `useSession()` themselves and show the guest form (a "Log in"
 * button, no tabs) when signed out — the header-only trade-off that `Sign
 * in`-vs-account always needed, without a second page to keep in step with
 * this one.
 *
 * `/home` still exists and still renders this directly, so nothing that
 * already links there breaks.
 */
export default function HomeRoute() {
  return <HomePage />;
}
