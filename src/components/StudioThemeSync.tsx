import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { useEffect } from "react";

const STYLE_ID = "gatheros-studio-theme";

/**
 * Applies the Studio theme to the authenticated app without changing the
 * component structure. Public pages keep their own scoped brand variables.
 */
export function StudioThemeSync() {
  const appearance = useQuery(api.studio.publicAppearance);
  const theme = appearance?.theme;

  useEffect(() => {
    if (!theme) return;
    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    const muted = (weight: number) =>
      `color-mix(in srgb, ${theme.navy} ${weight}%, ${theme.paper})`;
    style.textContent = `
      :root:not(.dark) {
        --radius: ${theme.radius};
        --brand-navy: ${theme.navy};
        --brand-green: ${theme.green};
        --brand-deep: ${theme.deepNavy};
        --brand-paper: ${theme.paper};
        --brand-sand: ${theme.sand};
        --background: ${theme.paper};
        --foreground: ${theme.navy};
        --card: #ffffff;
        --card-foreground: ${theme.navy};
        --popover: #ffffff;
        --popover-foreground: ${theme.navy};
        --primary: ${theme.navy};
        --primary-foreground: ${theme.paper};
        --secondary: ${theme.sand};
        --secondary-foreground: ${theme.navy};
        --muted: ${theme.sand};
        --muted-foreground: ${muted(62)};
        --accent: ${theme.green};
        --accent-foreground: ${theme.deepNavy};
        --border: ${muted(14)};
        --input: ${muted(22)};
        --ring: ${theme.green};
        --chart-1: ${theme.navy};
        --chart-2: ${theme.green};
        --chart-3: ${theme.deepNavy};
        --chart-4: ${theme.sand};
        --chart-5: ${muted(72)};
        --sidebar: ${theme.deepNavy};
        --sidebar-foreground: color-mix(in srgb, ${theme.paper} 84%, transparent);
        --sidebar-primary: ${theme.green};
        --sidebar-primary-foreground: ${theme.deepNavy};
        --sidebar-accent: color-mix(in srgb, ${theme.deepNavy} 72%, ${theme.navy});
        --sidebar-accent-foreground: ${theme.paper};
        --sidebar-border: color-mix(in srgb, ${theme.paper} 12%, transparent);
        --sidebar-ring: ${theme.green};
      }
      .dark {
        --radius: ${theme.radius};
        --brand-navy: ${theme.navy};
        --brand-green: ${theme.green};
        --brand-deep: ${theme.deepNavy};
        --brand-paper: ${theme.paper};
        --brand-sand: ${theme.sand};
        --background: ${theme.deepNavy};
        --foreground: ${theme.paper};
        --card: color-mix(in srgb, ${theme.deepNavy} 84%, white);
        --card-foreground: ${theme.paper};
        --popover: color-mix(in srgb, ${theme.deepNavy} 84%, white);
        --popover-foreground: ${theme.paper};
        --primary: ${theme.green};
        --primary-foreground: ${theme.deepNavy};
        --secondary: color-mix(in srgb, ${theme.deepNavy} 74%, ${theme.navy});
        --secondary-foreground: ${theme.paper};
        --muted: color-mix(in srgb, ${theme.deepNavy} 78%, ${theme.navy});
        --muted-foreground: color-mix(in srgb, ${theme.paper} 62%, ${theme.deepNavy});
        --accent: ${theme.green};
        --accent-foreground: ${theme.deepNavy};
        --border: color-mix(in srgb, ${theme.paper} 16%, transparent);
        --input: color-mix(in srgb, ${theme.paper} 22%, transparent);
        --ring: ${theme.green};
        --chart-1: ${theme.green};
        --chart-2: color-mix(in srgb, ${theme.green} 65%, white);
        --chart-3: ${theme.paper};
        --chart-4: ${theme.navy};
        --chart-5: ${theme.sand};
        --sidebar: color-mix(in srgb, ${theme.deepNavy} 84%, black);
        --sidebar-foreground: color-mix(in srgb, ${theme.paper} 84%, transparent);
        --sidebar-primary: ${theme.green};
        --sidebar-primary-foreground: ${theme.deepNavy};
        --sidebar-accent: color-mix(in srgb, ${theme.deepNavy} 70%, ${theme.navy});
        --sidebar-accent-foreground: ${theme.paper};
        --sidebar-border: color-mix(in srgb, ${theme.paper} 14%, transparent);
        --sidebar-ring: ${theme.green};
      }
    `;
    document.documentElement.dataset.studioRadius = theme.radius;
    document.documentElement.dataset.studioDarkMode = String(theme.darkMode);
  }, [theme]);

  return null;
}
