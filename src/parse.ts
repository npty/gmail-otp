export const KEYWORDS =
  /otp|one[- ]?time|verification|verify|passcode|security code|auth(?:entication)? code|\bcode\b|\bpin\b|รหัส/i;

/** Same words as KEYWORDS, as a Gmail search clause (server-side narrowing). */
export const GMAIL_QUERY =
  '(otp OR "one time" OR "one-time" OR verification OR verify OR passcode OR "security code" OR "auth code" OR "authentication code" OR code OR pin OR รหัส)';

const NEAR = /(?:otp|code|passcode|pin|password)\D{0,40}?(?<!\w|\d\.)(\d{4,8})(?!\w|\.\d)/i;
const ANY = /(?<![\w,/-]|\d\.)(\d{4,8})(?![\w,/-]|\.\d)/;

/** Returns the OTP in `text`, or null. Needs a keyword; prefers a number right after one. */
export function findCode(text: string): string | null {
  if (!KEYWORDS.test(text)) return null;
  return (NEAR.exec(text) ?? ANY.exec(text))?.[1] ?? null;
}

export interface Part {
  mimeType?: string;
  body?: { data?: string };
  parts?: Part[];
}

/** Plain text of a Gmail message payload (HTML tags stripped). */
export function bodyText(payload: Part): string {
  const out: string[] = [];
  const stack = [payload];
  for (let p = stack.pop(); p; p = stack.pop()) {
    stack.push(...(p.parts ?? []));
    const data = p.body?.data;
    if (!data || !p.mimeType?.startsWith("text/")) continue;
    let text = Buffer.from(data, "base64url").toString("utf8");
    if (p.mimeType === "text/html") {
      text = text.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
    }
    out.push(text);
  }
  return out.join(" ");
}
