import Image from "next/image";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  /** Pixel size for width/height (square mark). */
  size?: number;
  priority?: boolean;
};

/** SecureFlow mark from `/public/images/nav_logo.png`. */
export function BrandLogo({ className, size = 32, priority = false }: BrandLogoProps) {
  return (
    <Image
      src="/images/nav_logo.png"
      alt="SecureFlow"
      width={size}
      height={size}
      priority={priority}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
