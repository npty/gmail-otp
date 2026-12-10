import { chmodSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const dir = join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "otp");
export const paths = {
  config: join(dir, "config.json"),
  refresh: join(dir, "refresh_token"),
  access: join(dir, "access_token"),
};

export interface Credentials {
  clientId: string;
  clientSecret: string;
}

/** OAuth client from env (OTP_CLIENT_ID / OTP_CLIENT_SECRET) or ~/.config/otp/config.json. */
export function loadCredentials(): Credentials {
  let clientId = process.env.OTP_CLIENT_ID;
  let clientSecret = process.env.OTP_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    try {
      const f = JSON.parse(readFileSync(paths.config, "utf8"));
      clientId ||= f.client_id;
      clientSecret ||= f.client_secret;
    } catch {}
  }
  if (!clientId || !clientSecret) {
    throw new Error(
      `Missing Google OAuth client. Set OTP_CLIENT_ID and OTP_CLIENT_SECRET, or write {"client_id","client_secret"} to ${paths.config}`,
    );
  }
  return { clientId, clientSecret };
}

export function readFile(path: string): string | null {
  try {
    return readFileSync(path, "utf8").trim();
  } catch {
    return null;
  }
}

export function writeSecret(path: string, value: string): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  writeFileSync(path, value, { mode: 0o600 });
  chmodSync(path, 0o600);
}

export function ageSeconds(path: string): number {
  try {
    return (Date.now() - statSync(path).mtimeMs) / 1000;
  } catch {
    return Infinity;
  }
}

export function remove(path: string): void {
  rmSync(path, { force: true });
}
