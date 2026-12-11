// Addresses that always hold the super administrator role on this deployment.
// Someone still has to prove they control the inbox to receive a sign-in code;
// this list decides which addresses are allowed to ask for one and which role
// they get afterwards. Add or remove an address here, then deploy.
export const FOUNDER_ADMIN_EMAILS = [
  "admin@thegatheringandco.online",
  "jack@thegatheringandco.online",
] as const;

export function isFounderAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (FOUNDER_ADMIN_EMAILS as readonly string[]).includes(normalized);
}
