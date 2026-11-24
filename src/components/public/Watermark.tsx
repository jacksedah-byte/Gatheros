import { api } from "@/convex/_generated/api";
import { useBranding } from "@/hooks/use-branding";
import { cn } from "@/lib/utils";
import type { WatermarkPlacement } from "@/lib/studio-content";
import { useQuery } from "convex/react";

/**
 * A watermark uses only an uploaded circular mark, falling back to the existing
 * brand file. It is decorative, pointer-events-none and never contains text.
 */
export function Watermark({
  placement,
  className,
}: {
  placement: WatermarkPlacement;
  className?: string;
}) {
  const appearance = useQuery(api.studio.publicAppearance);
  const { circularLogoUrl } = useBranding();
  const settings = appearance?.watermark;
  if (!settings?.enabled || !settings.placements?.[placement]) return null;
  const src = circularLogoUrl ?? "/logo.png";
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn(
        "pointer-events-none absolute z-0 max-w-none select-none object-contain",
        settings.position === "centre" && "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
        settings.position === "bottom-right" && "right-[-4%] bottom-[-10%]",
        settings.position === "behind-heading" && "top-8 right-0 translate-x-1/4",
        className,
      )}
      style={{
        opacity: Math.max(0, Math.min(12, settings.opacity)) / 100,
        width: settings.size,
      }}
    />
  );
}
