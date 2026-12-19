import { readdir } from "node:fs/promises";
import path from "node:path";

const SKIP = new Set(["node_modules", ".git", "dist", ".next", "out", "coverage"]);

/** Every *.twin.ts file under dir, sorted, skipping dependency and build folders. */
export async function findTwins(dir: string): Promise<string[]> {
  const found: string[] = [];
  async function walk(d: string) {
    for (const entry of await readdir(d, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name) && !entry.name.startsWith(".")) await walk(path.join(d, entry.name));
      } else if (entry.name.endsWith(".twin.ts")) {
        found.push(path.relative(process.cwd(), path.join(d, entry.name)).split(path.sep).join("/"));
      }
    }
  }
  await walk(dir);
  return found.sort();
}
