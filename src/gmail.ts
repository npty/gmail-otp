const BASE = "https://gmail.googleapis.com/gmail/v1/users/me/messages";

export class GmailError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export interface Message {
  id: string;
  snippet: string;
  internalDate: string;
  payload: {
    headers: { name: string; value: string }[];
    mimeType?: string;
    body?: { data?: string };
    parts?: Message["payload"][];
  };
}

async function get<T>(token: string, url: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new GmailError(res.status, `Gmail ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

export async function search(token: string, q: string, max = 10): Promise<string[]> {
  const url = `${BASE}?${new URLSearchParams({ q, maxResults: String(max) })}`;
  const { messages = [] } = await get<{ messages?: { id: string }[] }>(token, url);
  return messages.map((m) => m.id);
}

export const getMetadata = (token: string, id: string) =>
  get<Message>(token, `${BASE}/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`);

export const getFull = (token: string, id: string) => get<Message>(token, `${BASE}/${id}?format=full`);

export const header = (m: Message, name: string): string =>
  m.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";
