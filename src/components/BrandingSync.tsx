import { useBranding } from "@/hooks/use-branding";
import { useEffect } from "react";

function setIcon(rel: string, href: string, type?: string) {
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
  if (type) link.type = type;
  else link.removeAttribute("type");
}

/** Applies saved workspace branding to the browser chrome on every route. */
export function BrandingSync() {
  const { appName, companyName, logoUrl, faviconUrl, iconUrl } = useBranding();

  useEffect(() => {
    try {
      localStorage.setItem(
        "gatheros:branding",
        JSON.stringify({
          appName,
          companyName,
          logoUrl: logoUrl ?? iconUrl ?? faviconUrl,
        }),
      );
    } catch {
      // Branding still applies to this session if storage is unavailable.
    }
    document.title = `${appName} · ${companyName}`;
    const favicon = faviconUrl ?? "/favicon-32.png";
    const appIcon = iconUrl ?? "/apple-touch-icon.png";
    const type = favicon.endsWith(".svg")
      ? "image/svg+xml"
      : favicon.endsWith(".png")
        ? "image/png"
        : favicon.endsWith(".webp")
          ? "image/webp"
          : undefined;
    setIcon("icon", favicon, type);
    setIcon("apple-touch-icon", appIcon);
    const theme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (theme) theme.content = "#071b15";
    const applicationName = document.querySelector<HTMLMetaElement>(
      'meta[name="application-name"]',
    );
    if (applicationName) applicationName.content = appName;
  }, [appName, companyName, logoUrl, faviconUrl, iconUrl]);

  return null;
}
