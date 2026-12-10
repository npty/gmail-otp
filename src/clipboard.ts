import { spawnSync } from "node:child_process";

const TOOLS: [string, string[]][] =
  process.platform === "darwin" ? [["pbcopy", []]]
  : process.platform === "win32" ? [["clip", []]]
  : [["wl-copy", []], ["xclip", ["-selection", "clipboard"]], ["xsel", ["--clipboard", "--input"]]];

export function copy(text: string): void {
  for (const [cmd, args] of TOOLS) {
    if (spawnSync(cmd, args, { input: text }).status === 0) return;
  }
  throw new Error(`No clipboard tool found (tried: ${TOOLS.map(([c]) => c).join(", ")})`);
}
