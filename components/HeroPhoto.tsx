import { getImageProps } from "next/image";

/**
 * The Begampura photograph, art-directed per screen.
 * Phones get /hero-mobile.jpg — a dedicated crop of the same photo around the
 * white domes, palms and masjid tower — so a tall phone never has to upscale
 * and centre-crop the wide desktop frame (which is what made it look blurred).
 * Desktop keeps the full /hero.jpg. A <picture> element means only the one
 * matching image is downloaded.
 */
export default function HeroPhoto({
  alt,
  sizes = "100vw",
  className = "object-cover",
  eager = false,
}: {
  alt: string;
  sizes?: string;
  className?: string;
  eager?: boolean;
}) {
  const {
    props: { srcSet: desktop, ...rest },
  } = getImageProps({ alt, src: "/hero.jpg", width: 2200, height: 1298, quality: 82, sizes });
  const {
    props: { srcSet: mobile },
  } = getImageProps({ alt, src: "/hero-mobile.jpg", width: 1260, height: 1238, quality: 85, sizes });

  return (
    <picture className="absolute inset-0 block h-full w-full">
      <source media="(max-width: 767px)" srcSet={mobile} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...rest}
        alt={alt}
        fetchPriority={eager ? "high" : undefined}
        className={`absolute inset-0 h-full w-full ${className}`}
      />
    </picture>
  );
}
