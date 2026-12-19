import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ProofStatus } from "./report.js";

const FILES = ["src/lib.rt", "specs/Lib.antt", "proofs/Invariants.antt", "proofs/Lib.antt"];
const TIMEOUT_MS = 15 * 60 * 1000;

/**
 * Sends a twin's Rattle crate to a verifier service, which runs the Rattle
 * compiler on it. The protocol is ProofPilot's (github.com/abdulrehmankz1/proofpilot,
 * verifier/): POST /verify with the crate's files, answer { proved, log }.
 * Without a verifier URL the proof is reported as unchecked, never as proved.
 */
export async function proveCrate(crateDir: string, url = process.env.SHADOWPROOF_VERIFIER_URL, token = process.env.SHADOWPROOF_VERIFIER_TOKEN): Promise<ProofStatus> {
  if (!url) return { status: "unchecked", detail: "No verifier is configured (SHADOWPROOF_VERIFIER_URL is unset)." };
  const files: Record<string, string> = {};
  for (const file of FILES) {
    const text = await readFile(path.join(crateDir, file), "utf8").catch(() => undefined);
    if (text !== undefined) files[file] = text;
  }
  if (!files["src/lib.rt"]) return { status: "unchecked", detail: `${crateDir} has no src/lib.rt.` };
  try {
    const response = await fetch(new URL("/verify", url), {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ crate_name: path.basename(crateDir).replace(/-/g, "_"), files }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return { status: "unchecked", detail: `The verifier answered ${response.status}.` };
    const body = (await response.json()) as { proved: boolean; log: string };
    return { status: body.proved ? "proved" : "failed", detail: body.log };
  } catch (error) {
    return { status: "unchecked", detail: `The verifier could not be reached: ${error instanceof Error ? error.message : String(error)}` };
  }
}
