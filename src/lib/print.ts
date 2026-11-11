type PrintBranding = {
  appName?: string;
  companyName?: string;
  logoUrl?: string | null;
};

function currentBranding(): Required<Omit<PrintBranding, "logoUrl">> & {
  logoUrl: string;
} {
  try {
    const stored = JSON.parse(
      localStorage.getItem("gatheros:branding") ?? "{}",
    ) as PrintBranding;
    return {
      appName: stored.appName || "GatherOS",
      companyName: stored.companyName || "The Gathering & Co.",
      logoUrl: stored.logoUrl || "/logo.png",
    };
  } catch {
    return {
      appName: "GatherOS",
      companyName: "The Gathering & Co.",
      logoUrl: "/logo.png",
    };
  }
}

export function printHtml(title: string, bodyHtml: string) {
  const win = window.open("", "_blank", "width=1000,height=760");
  if (!win) return false;
  const brand = currentBranding();
  win.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }
  body { font-family: "Open Sans", Arial, sans-serif; color: #10201b; font-size: 11px; line-height: 1.5; margin: 0; }
  h1, h2, h3 { font-family: "Montserrat", Arial, sans-serif; letter-spacing: -0.01em; margin: 0; }
  h1 { font-size: 22px; }
  h2 { font-size: 14px; margin-top: 22px; border-bottom: 1px solid #d5e0da; padding-bottom: 6px; }
  h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #5f746b; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #145c46; padding-bottom: 10px; }
  .brand { display: flex; align-items: center; gap: 8px; }
  .mark { width: 30px; height: 30px; object-fit: contain; border-radius: 4px; }
  .muted { color: #5f746b; }
  .small { font-size: 9px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; margin-top: 12px; }
  .label { font-size: 8px; text-transform: uppercase; letter-spacing: 0.12em; color: #5f746b; margin-bottom: 2px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { text-align: left; font-size: 8px; text-transform: uppercase; letter-spacing: 0.08em; color: #5f746b; border-bottom: 1px solid #d5e0da; padding: 5px 4px; }
  td { border-bottom: 1px solid #e7efe9; padding: 5px 4px; vertical-align: top; }
  .right { text-align: right; }
  .badge { border: 1px solid #d5e0da; border-radius: 3px; padding: 1px 4px; font-size: 8px; }
  footer { margin-top: 24px; border-top: 1px solid #d5e0da; padding-top: 8px; font-size: 8px; color: #5f746b; display: flex; justify-content: space-between; }
  .notice { border: 1px solid #d5e0da; background: #f2f6f3; padding: 8px 10px; font-size: 9px; color: #5f746b; margin-top: 12px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand"><img class="mark" src="${escapeHtml(brand.logoUrl)}" alt="" /><div><strong>${escapeHtml(brand.companyName.toUpperCase())}</strong><div class="small muted">${escapeHtml(brand.appName)} · Internal operating system</div></div></div>
      <h1 style="margin-top:14px">${title}</h1>
    </div>
    <div class="right small muted">Generated ${new Date().toLocaleString("en-KE")}<br/>Africa/Nairobi</div>
  </div>
  ${bodyHtml}
  <footer><span>${escapeHtml(brand.companyName)} · Internal document generated from ${escapeHtml(brand.appName)} records</span><span>Record-derived · Verify before external use</span></footer>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`);
  win.document.close();
  return true;
}

export function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
