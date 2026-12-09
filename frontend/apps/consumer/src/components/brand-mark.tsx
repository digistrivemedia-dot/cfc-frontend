import Image from "next/image";

/**
 * The real CFC lockup — building, house, swoosh, wordmark and tagline in one
 * image — ported from the mobile app's `assets/logo.png` (1462×1076) rather
 * than redrawn. The web app had never used this asset anywhere: the auth
 * screens drew a generic shield+house SVG, the header used a plain "C"
 * badge. One image, one component, matching `BrandMark` in the mobile repo.
 */
const RATIO = 1076 / 1462;
const SIZES = { large: 240, medium: 170 } as const;

export function BrandMark({ size = "large" }: { size?: "large" | "medium" }) {
  const width = SIZES[size];
  return (
    <div className="flex justify-center">
      <Image
        src="/logo.png"
        alt="CityFamilyCare, at your service"
        width={width}
        height={Math.round(width * RATIO)}
        priority
      />
    </div>
  );
}
