import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { ageSeconds, loadCredentials, paths, readFile, remove, writeSecret, type Credentials } from "./config.js";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ACCESS_TTL_SECONDS = 3000; // Google access tokens live ~1h

export class AuthError extends Error {}

async function tokenRequest(params: Record<string, string>): Promise<Record<string, string>> {
  const res = await fetch(TOKEN_URL, { method: "POST", body: new URLSearchParams(params) });
  const json = (await res.json()) as Record<string, string>;
  if (!res.ok) throw new AuthError(`${json.error}: ${json.error_description ?? ""}`.trim());
  return json;
}

/** Cached access token; refreshed from the stored refresh token when stale. */
export async function getAccessToken({ clientId, clientSecret } = loadCredentials()): Promise<string> {
  if (ageSeconds(paths.access) < ACCESS_TTL_SECONDS) {
    const cached = readFile(paths.access);
    if (cached) return cached;
  }
  const refresh = readFile(paths.refresh);
  if (!refresh) throw new AuthError("Not signed in");
  const { access_token } = await tokenRequest({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refresh,
    grant_type: "refresh_token",
  });
  writeSecret(paths.access, access_token);
  return access_token;
}

export const clearAccessToken = () => remove(paths.access);

function openBrowser(url: string): void {
  const [cmd, args]: [string, string[]] =
    process.platform === "darwin" ? ["open", [url]]
    : process.platform === "win32" ? ["cmd", ["/c", "start", "", url.replace(/&/g, "^&")]]
    : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

/** One-time browser consent (gmail.readonly) via a loopback redirect; stores the refresh token. */
export async function authorize({ clientId, clientSecret }: Credentials = loadCredentials()): Promise<void> {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const redirectUri = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const url =
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/gmail.readonly",
      access_type: "offline",
      prompt: "consent",
    });
  console.log(`Approve in browser (gmail.readonly only):\n${url}`);

  const code = await new Promise<string>((resolve, reject) => {
    server.on("request", (req, res) => {
      const q = new URL(req.url ?? "/", redirectUri).searchParams;
      res.end(q.get("code") ? "Authorized. You can close this tab." : "Authorization failed.");
      if (q.get("code")) resolve(q.get("code")!);
      else if (q.get("error")) reject(new AuthError(q.get("error")!));
    });
    openBrowser(url);
  }).finally(() => server.close());

  const { refresh_token } = await tokenRequest({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  writeSecret(paths.refresh, refresh_token);
  clearAccessToken();
  console.log(`Saved ${paths.refresh}`);
}
