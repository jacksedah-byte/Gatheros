import { describe, expect, test } from "bun:test";
import { GATHER_ROLES } from "../schema";
import {
  DEFAULT_ACCESS_SCOPE,
  MODULES,
  ROLE_ACCESS,
  can,
  capabilities,
  effectiveAccessScope,
} from "./access";

describe("role access", () => {
  test("every role has an access entry and a default scope", () => {
    for (const role of GATHER_ROLES) {
      expect(ROLE_ACCESS[role]).toBeDefined();
      expect(DEFAULT_ACCESS_SCOPE[role]).toBeDefined();
    }
  });

  test("a pending account can open nothing, notifications included", () => {
    for (const moduleName of MODULES) {
      expect(can("pending", moduleName, "read")).toBe(false);
      expect(can("pending", moduleName, "write")).toBe(false);
    }
    const caps = capabilities("pending");
    expect(caps.admin).toBe(false);
    expect(caps.canApprove).toBe(false);
  });

  test("only the super administrator holds admin rights", () => {
    const admins = GATHER_ROLES.filter((role) => ROLE_ACCESS[role].admin);
    expect(admins).toEqual(["super_admin"]);
    expect(can("executive", "admin", "write")).toBe(false);
  });

  test("write access never exceeds read access", () => {
    for (const role of GATHER_ROLES) {
      for (const moduleName of MODULES) {
        if (moduleName === "notifications") continue;
        if (can(role, moduleName, "write")) {
          expect([role, moduleName, can(role, moduleName, "read")]).toEqual([
            role,
            moduleName,
            true,
          ]);
        }
      }
    }
  });

  test("the reviewer role is read-only", () => {
    for (const moduleName of MODULES) {
      if (moduleName === "notifications") continue;
      expect(can("reviewer", moduleName, "write")).toBe(false);
    }
  });

  test("an account without a role falls back to the narrowest scope", () => {
    expect(effectiveAccessScope({})).toBe("own");
    expect(effectiveAccessScope({ gatherRole: "finance_manager" })).toBe("all");
    expect(
      effectiveAccessScope({
        gatherRole: "freelancer",
        accessScope: "department",
      }),
    ).toBe("department");
  });
});
