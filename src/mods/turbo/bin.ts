// deno-lint-ignore-file no-explicit-any

import { Nullable } from "@/libs/nullable/mod.ts";
import { parse } from "@/libs/parse/mod.ts";
import { Wallet } from "@/libs/wallet/mod.ts";
import { base58 } from "@hazae41/base58";
import { Packed } from "@hazae41/webpack";
import { Endpoint } from "./mod.ts";

export async function use(server: Endpoint, wallet: Nullable<Wallet>, module: string) {
  while (true) {
    try {
      const input = prompt(`${module.slice(0, 8)}@${server.url.origin}:~#`)

      if (input == null)
        break

      const [command, ...args] = input.trim().split(" ")

      if (!command)
        continue
      if (command === "exit")
        break

      if (["c", "call"].includes(command)) {
        const [method, ...params] = args

        const result = await server.execute(module, method, parse(params))

        console.log(result)

        continue
      }

      if (["s", "sign"].includes(command)) {
        const [method, ...params] = args

        if (wallet == null)
          throw new Error("Not connected")

        const uuid = await server.whoami()

        const ed25519 = "df4ef0e0ca821f14489e28a14e6b0cf137afce9e1b078e4d02ed1e9029f5ff41"

        const namespaces = wallet.stl.namespaces as any

        const pubkeyAsB58 = namespaces.solana.accounts[0].split(":").at(-1)
        const pubkeyAsRaw = base58.decode(pubkeyAsB58)

        const nonce = await server.execute<bigint>(ed25519, "nonce", [pubkeyAsRaw])

        const messageAsRaw = Packed.encode([uuid, module, method, parse(params), nonce])
        const messageAsB58 = base58.encode(messageAsRaw)

        const request = { method: "solana_signMessage", params: { pubkey: pubkeyAsB58, message: messageAsB58 } }

        const response = await wallet.wcs.request<{ signature: string }>({ chainId: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", request })

        const signatureAsB58 = response.signature
        const signatureAsRaw = base58.decode(signatureAsB58)

        const result = await server.execute(ed25519, "call", [module, method, parse(params), pubkeyAsRaw, signatureAsRaw])

        console.log(result)

        continue
      }

      console.log("- Call method: c/call <method> <...params>")
      console.log("- Call method with Ed25519 session: s/sign <method> <...params>")

      continue
    } catch (e: unknown) {
      console.error(e)
    }
  }
}

export async function run(server: Endpoint) {
  let wallet: Nullable<Wallet> = null

  while (true) {
    try {
      const input = prompt(`${server.url.origin}:~#`)

      if (input == null)
        break

      const [command, ...args] = input.trim().split(" ")

      if (!command)
        continue
      if (command === "exit")
        break

      if (["c", "connect"].includes(command)) {
        const _ = args

        wallet = await Wallet.propose()

        continue
      }

      if (["d", "deploy"].includes(command)) {
        const [file, ...params] = args

        const module = await server.create(file, parse(params))

        console.log(module)

        continue
      }

      if (["du", "deploy-and-use"].includes(command)) {
        const [file, ...params] = args

        const module = await server.create(file, parse(params))

        console.log(module)

        await use(server, wallet, module)

        continue
      }

      if (["u", "use"].includes(command)) {
        const [module] = args

        await use(server, wallet, module)

        continue
      }

      console.log("- Connect wallet: c/connect")
      console.log("- Deploy module: d/deploy <file> <...params>")
      console.log("- Use module: u/use <module>")
      console.log("- Deploy and use module: du/deploy-and-use <file> <...params>")

      continue
    } catch (e: unknown) {
      console.error(e)
    }
  }
}

export async function main(args: string[]) {
  const [server] = args

  if (!server)
    throw new Error()

  await run(new Endpoint(new URL(server)))
}

if (import.meta.main) {
  await main(process.argv.slice(2));
}