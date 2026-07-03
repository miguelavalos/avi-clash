import { describe, expect, it } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { aviClashBrand, colors } from "../src/theme/tokens";

const repoRoot = new URL("..", import.meta.url).pathname;

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(join(repoRoot, path), "utf8")) as T;
}

describe("Avi Clash app contract", () => {
  it("keeps the public prototype on Apps AV brand anchors", () => {
    expect(aviClashBrand.suiteName).toBe("Apps AV");
    expect(aviClashBrand.productName).toBe("Avi Clash");
    expect(aviClashBrand.companionName).toBe("Avi");
    expect(colors.ink).toBe("#3A3A36");
    expect(colors.green).toBe("#6DBE45");
    expect(colors.line).toBe("#C8D1CB");
  });

  it("does not claim Account AV login in the guest-first Expo prototype", () => {
    const packageJson = readJson<{ scripts: Record<string, string>; dependencies: Record<string, string> }>("package.json");
    const appJson = readJson<{ expo: { ios?: { infoPlist?: Record<string, string> } } }>("app.json");

    expect(aviClashBrand.identityMode).toBe("guest-first");
    expect(aviClashBrand.accountMode).toBe("not-configured");
    expect(packageJson.scripts.testflight).toContain("private runbooks");
    expect(packageJson.dependencies["@clerk/clerk-expo"]).toBeUndefined();
    expect(appJson.expo.ios?.infoPlist?.ACCOUNTAV_PUBLISHABLE_KEY).toBeUndefined();
    expect(appJson.expo.ios?.infoPlist?.ACCOUNTAV_KEYCHAIN_ACCESS_GROUP).toBeUndefined();
  });
});
