/**
 * iOS asks before an app may reach the local network, and fails the request that made it ask.
 * Addresses inside a VPN such as Tailscale (100.64/10) are exempt.
 */
export function isLocalNetworkHost(address: string): boolean {
  let host: string;
  try {
    host = new URL(address.includes("://") ? address.trim() : `http://${address.trim()}`).hostname;
  } catch {
    return false;
  }
  if (host.endsWith(".local")) return true;
  const [a, b, ...rest] = host.split(".").map(Number);
  if (a === undefined || b === undefined || rest.length !== 2) return false;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

const RETRIES = 3;

/**
 * Repeats a pairing attempt that could not reach a local address. The prompt makes the app inactive,
 * so each retry first waits for it to be answered; the permission then takes a moment to apply.
 */
export async function retryPastLocalNetworkPrompt<
  Outcome extends { readonly unreachable?: boolean },
>(input: {
  readonly address: string;
  readonly attempt: () => Promise<Outcome>;
  readonly pause: () => Promise<void>;
  readonly untilActive: () => Promise<void>;
  readonly cancelled: () => boolean;
}): Promise<Outcome> {
  let outcome = await input.attempt();
  if (!isLocalNetworkHost(input.address)) return outcome;
  for (let retry = 0; outcome.unreachable && retry < RETRIES; retry += 1) {
    await input.pause();
    await input.untilActive();
    if (input.cancelled()) return outcome;
    outcome = await input.attempt();
  }
  return outcome;
}
