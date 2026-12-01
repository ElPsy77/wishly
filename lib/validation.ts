/** Returns a normalized http(s) URL, or null if the value is not a safe web link. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function shopLinkLabel(value: string, index: number): string {
  try {
    return new URL(value).hostname.replace(/^www\./i, "") || `Магазин ${index + 1}`;
  } catch {
    return `Магазин ${index + 1}`;
  }
}
