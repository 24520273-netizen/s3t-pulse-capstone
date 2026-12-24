// Adapted from Lab5 Homework2; references are data, never executable content.
export function isAllowedSourceReference(value: string): boolean {
  const normalized = value.normalize("NFKC").replace(/[\s\u007f]/g, "");
  if (!normalized) return true;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(normalized)) return true;
  try {
    const url = new URL(normalized);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}
