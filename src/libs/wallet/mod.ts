// deno-lint-ignore-file no-namespace

import { print } from "@/libs/qrcode/mod.ts";
import { IrnClient, WalletConnect, WcPairing, WcSession, WcSessionSettleParams } from "@hazae41/latrine";

export interface Wallet {
  readonly wcs: WcSession,
  readonly jwk: Uint8Array,
  readonly stl: WcSessionSettleParams
}

export namespace Wallet {

  export const metadata = {
    name: "Latrine",
    description: "Alternative WalletConnect client",
    url: "https://github.com/hazae41/latrine",
    icons: [],
  }

  export const requiredNamespaces = {
    // eip155: {
    //   chains: ["eip155:1"],
    //   methods: ["personal_sign"],
    //   events: []
    // },
    solana: {
      chains: ["solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"],
      methods: ["solana_signMessage"],
      events: []
    }
  }
  export async function propose(signal = new AbortController().signal) {
    await using stack = new AsyncDisposableStack()

    let success = false

    const cleaner = new AbortController()
    stack.defer(() => cleaner.abort())

    const jwk = crypto.getRandomValues(new Uint8Array(32))

    const client = await IrnClient.open(WalletConnect.RELAY, jwk, "c6c9bacd35afa3eb9e6cccf6d8464395")

    stack.defer(() => success ? undefined : client.close())

    const pairing = await WcPairing.generate(client)

    print(pairing.url)

    console.log(pairing.url)

    const upgraded = Promise.withResolvers<WcSession>()
    stack.defer(() => upgraded.reject())
    upgraded.promise.catch(() => { })

    pairing.addEventListener("upgrade", event => upgraded.resolve(event.data), { signal: cleaner.signal })
    pairing.addEventListener("close", upgraded.reject, { signal: cleaner.signal })
    signal.addEventListener("abort", upgraded.reject, { signal: cleaner.signal })

    await pairing.open()

    stack.defer(async () => success ? undefined : await pairing.close())
    stack.defer(async () => success ? undefined : await pairing.delete())

    await pairing.propose({ self: metadata, requiredNamespaces }, signal)

    const session = await upgraded.promise

    await pairing.delete()
    await pairing.close()

    session.addEventListener("close", () => console.log("Session closed"), { signal: session.closing })

    const settled = Promise.withResolvers<WcSessionSettleParams>()
    stack.defer(() => settled.reject())
    settled.promise.catch(() => { })

    session.addEventListener("settle", event => settled.resolve(event.data), { signal: cleaner.signal })
    session.addEventListener("close", settled.reject, { signal: cleaner.signal })
    signal.addEventListener("abort", settled.reject, { signal: cleaner.signal })

    await session.open()

    stack.defer(async () => success ? undefined : await session.close())
    stack.defer(async () => success ? undefined : await session.delete())

    const stl = await settled.promise

    success = true

    return { wcs: session, jwk, stl } satisfies Wallet
  }

}
