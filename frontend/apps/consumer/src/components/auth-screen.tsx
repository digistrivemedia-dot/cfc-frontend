/**
 * The shell around every auth screen — a single centred column, matching the
 * mobile app's `PhoneFrame` + `SafeAreaView` auth screens exactly: no
 * marketing panel, no assurance cards, no two-column desktop split. Replaces
 * `AuthShell`, which built a wide two-column layout with trust badges and
 * terms links baked in — none of which exist on mobile's login, register,
 * OTP or forgot-password screens.
 */
export function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen justify-center bg-canvas">
      <main className="w-full max-w-sm px-4 py-8 md:px-6">{children}</main>
    </div>
  );
}
