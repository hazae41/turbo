# Turbo

Command-line tools for [Turbine](https://github.com/hazae41/turbine)

```bash
deno install -A --global npm:@hazae41/turbo --name turbo
```

[**📦 NPM**](https://www.npmjs.com/package/@hazae41/turbo)

## Features

- Deploy and call modules
- Connect your Solana wallet
- Sign Ed25519 transactions

## Usage

```bash
turbo http://localhost:8080
```

```bash
turbo https://sin0.brume.tech
```

## Development

```bash
deno install -A --global ./src/bin.ts --name turbo --config ./deno.json -f --min-dep-age 0
```