import path from "node:path";

export const e2eDataDirectory = path.join(
  process.cwd(),
  "data",
  "playwright-e2e",
);
