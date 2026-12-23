import { describe, expect, it } from "vite-plus/test";

import { isLocalNetworkHost, retryPastLocalNetworkPrompt } from "./local-network-access";

type Outcome = { readonly ok: boolean; readonly unreachable?: boolean };
const UNREACHABLE: Outcome = { ok: false, unreachable: true };
const PAIRED: Outcome = { ok: true };

describe("isLocalNetworkHost", () => {
  it("covers what iOS asks about, and leaves out Tailscale and the internet", () => {
    for (const address of [
      "http://192.168.1.100:3773",
      "192.168.1.100:3773",
      "10.0.0.4",
      "172.20.1.1:3773",
      "http://studio.local:3773",
    ]) {
      expect(isLocalNetworkHost(address)).toBe(true);
    }
    for (const address of [
      "",
      "http://100.64.0.1:3773",
      "172.32.0.1",
      "127.0.0.1:3773",
      "https://prod.example.com",
    ]) {
      expect(isLocalNetworkHost(address)).toBe(false);
    }
  });
});

describe("retryPastLocalNetworkPrompt", () => {
  function run(address: string, outcomes: Array<Outcome>) {
    const steps: string[] = [];
    let cancelled = false;
    const result = retryPastLocalNetworkPrompt({
      address,
      attempt: async () => {
        steps.push("attempt");
        return outcomes.shift() ?? UNREACHABLE;
      },
      pause: async () => {
        steps.push("pause");
      },
      untilActive: async () => {
        steps.push("active");
        cancelled = outcomes.length === 0;
      },
      cancelled: () => cancelled,
    });
    return result.then((outcome) => ({ outcome, steps }));
  }

  it("tries again once the prompt has been answered", async () => {
    expect(await run("192.168.1.100:3773", [UNREACHABLE, PAIRED])).toEqual({
      outcome: PAIRED,
      steps: ["attempt", "pause", "active", "attempt"],
    });
  });

  it("gives up after three more tries, or when the form has closed", async () => {
    const all = await run(
      "192.168.1.100:3773",
      Array.from({ length: 9 }, () => UNREACHABLE),
    );
    expect(all.steps.filter((step) => step === "attempt")).toHaveLength(4);
    const closed = await run("192.168.1.100:3773", [UNREACHABLE]);
    expect(closed).toEqual({ outcome: UNREACHABLE, steps: ["attempt", "pause", "active"] });
  });

  it("does not repeat a refusal, or a failure outside the local network", async () => {
    const refused = { ok: false, unreachable: false };
    expect((await run("192.168.1.100:3773", [refused])).steps).toEqual(["attempt"]);
    expect((await run("100.64.0.1:3773", [UNREACHABLE])).steps).toEqual(["attempt"]);
  });
});
