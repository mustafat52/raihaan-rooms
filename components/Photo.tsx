import Image from "next/image";

/** Bundled photos go through Next's image optimizer (right size, WebP/AVIF). Owner uploads are served as they are. */
const bundled = (src: string) => src.startsWith("/rooms/") || src.startsWith("/hero") || src.startsWith("/places/");

export default function Photo({
  src,
  alt,
  sizes,
  priority = false,
  className = "",
  quality = 72,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  quality?: number;
}) {
  if (bundled(src)) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} quality={quality} className={className} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`absolute inset-0 h-full w-full ${className}`} />;
}
