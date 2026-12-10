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

function setMeta(property: string, content: string, kind: "name" | "property" = "property") {
  let meta = document.querySelector<HTMLMetaElement>(`meta[${kind}="${property}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute(kind, property);
    document.head.appendChild(meta);
  }
  meta.content = content;
}

/** Applies saved workspace and Studio branding to the browser chrome. */
export function BrandingSync() {
  const branding = useBranding();
  const {
    appName,
    companyName,
    logoUrl,
    faviconUrl,
    iconUrl,
    favicon32Url,
    appleTouchUrl,
    icon192Url,
    icon512Url,
    maskable512Url,
    socialShareUrl,
  } = branding;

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
    const favicon = favicon32Url ?? faviconUrl ?? "/favicon-32.png";
    const appleIcon = appleTouchUrl ?? "/apple-touch-icon.png";
    const smallIcon = icon192Url ?? icon512Url ?? iconUrl ?? "/icon-192.png";
    const largeIcon = icon512Url ?? iconUrl ?? "/icon-512.png";
    const maskable = maskable512Url ?? "/icon-maskable-512.png";
    setIcon("icon", favicon, favicon.endsWith(".svg") ? "image/svg+xml" : "image/png");
    setIcon("apple-touch-icon", appleIcon);
    setMeta("application-name", appName, "name");
    setMeta("apple-mobile-web-app-title", appName, "name");
    setMeta("og:title", `${appName} · ${companyName}`);
    setMeta("og:site_name", companyName);
    if (socialShareUrl) {
      setMeta("og:image", socialShareUrl);
      setMeta("twitter:image", socialShareUrl, "name");
      setMeta("twitter:card", "summary_large_image", "name");
    }
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (theme) theme.content = "#172C42";
    const applicationName = document.querySelector<HTMLMetaElement>(
      'meta[name="application-name"]',
    );
    if (applicationName) applicationName.content = appName;

    const manifest = {
      name: `${appName} · ${companyName}`,
      short_name: appName,
      description: branding.tagline,
      start_url: "/dashboard",
      display: "standalone",
      background_color: "#FAF6F0",
      theme_color: "#172C42",
      icons: [
        { src: smallIcon, sizes: "192x192", purpose: "any" },
        { src: largeIcon, sizes: "512x512", purpose: "any" },
        { src: maskable, sizes: "512x512", purpose: "maskable" },
      ],
    };
    const manifestUrl = URL.createObjectURL(
      new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" }),
    );
    setIcon("manifest", manifestUrl);
    return () => URL.revokeObjectURL(manifestUrl);
  }, [
    appName,
    companyName,
    logoUrl,
    faviconUrl,
    iconUrl,
    favicon32Url,
    appleTouchUrl,
    icon192Url,
    icon512Url,
    maskable512Url,
    socialShareUrl,
    branding.tagline,
  ]);

  return null;
}
