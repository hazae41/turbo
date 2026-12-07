#!/usr/bin/env node

import process from "node:process";
import { main } from "./mods/turbo/bin.ts";

if (import.meta.main) {
  await main(process.argv.slice(2));
}