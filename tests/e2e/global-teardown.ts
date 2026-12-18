import { rm } from "node:fs/promises";
import { e2eDataDirectory } from "./test-data-directory";

export default async function globalTeardown() {
  await rm(e2eDataDirectory, { recursive: true, force: true });
}
