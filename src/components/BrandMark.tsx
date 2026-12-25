import { useBranding } from "@/hooks/use-branding";
import { cn } from "@/lib/utils";
import { HOLIDAY_LOGO, holidayLogoOn } from "@/lib/holiday";

export function BrandMark({
  className,
  alt,
}: {
  className?: string;
  alt?: string;
}) {
  const { appName, logoUrl } = useBranding();
  return (
    <img
      src={holidayLogoOn() ? HOLIDAY_LOGO : logoUrl ?? "/logo.png"}
      alt={alt ?? `${appName} logo`}
      className={cn("size-8 shrink-0 rounded object-contain", className)}
    />
  );
}
