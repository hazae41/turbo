import { generate } from "@/libs/effort/mod.ts";
import { RpcError, RpcRequestPreinit, RpcResponse } from "@hazae41/jsonrpc";
import { Packed } from "@hazae41/webpack";
import { readFileSync } from "node:fs";

export interface Proof {
  readonly module: string,
  readonly method: string,
  readonly params: unknown[]

  readonly result: unknown,
  readonly sparks: bigint

  readonly reads: [string, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>][]
  readonly writes: [string, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>][]

  readonly logs: string[]
}

export class Endpoint {

  constructor(
    readonly url: URL
  ) { }

  async request<T>(subrequest: RpcRequestPreinit) {
    const headers = { "Content-Type": "application/json" }
    const content = JSON.stringify(subrequest)

    const response = await fetch(this.url, { method: "POST", headers, body: content })

    if (!response.ok)
      throw new Error("Failed to fetch", { cause: response })

    return RpcResponse.from<T>(await response.json()).getOrThrow()
  }

  async whoami() {
    return await this.request<string>({ method: "bob_uuid" })
  }

  async create(file: string, params: Array<unknown>) {
    const codeAsRaw = readFileSync(file)
    const codeAsHex = codeAsRaw.toHex()

    const saltAsRaw = Packed.encode(params)
    const saltAsHex = saltAsRaw.toHex()

    const effortAsRaw = await generate(codeAsRaw.length + saltAsRaw.length)
    const effortAsHex = effortAsRaw.toHex()

    return await this.request<string>({ method: "bob_create", params: [codeAsHex, saltAsHex, effortAsHex] })
  }

  async execute<T>(module: string, method: string, params: Array<unknown>) {
    for (let target = 1n; true; target *= 2n) {
      const paramsAsRaw = Packed.encode(params)
      const effortAsRaw = await generate(target)

      const paramsAsHex = paramsAsRaw.toHex()
      const effortAsHex = effortAsRaw.toHex()

      try {
        const resultAsHex = await this.request<string>({ method: "bob_execute", params: [module, method, paramsAsHex, effortAsHex] })
        const resultAsRaw = Uint8Array.fromHex(resultAsHex)

        const { logs, result } = Packed.decode(resultAsRaw) as Proof

        for (const log of logs)
          console.log(log)

        return result as T
      } catch (error: unknown) {
        if (error instanceof RpcError === false)
          throw error
        if (error.code === -32002)
          continue
        throw error
      }
    }
  }

}