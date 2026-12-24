/** Vendor workarounds while the capstone retains Mongoose 8 / MongoDB 6.x. */
export function isSupportedMongoConnection(uri: string): boolean {
  if (!/^mongodb:\/\/[^?#\s]+(?:\?[^#\s]*)?$/.test(uri)) return false;
  const query = uri.indexOf("?");
  const options = new URLSearchParams(query < 0 ? "" : uri.slice(query + 1));
  let authenticationSeen = false;
  for (const [rawKey, value] of options) {
    const key = rawKey.toLowerCase();
    if (key === "authmechanismproperties" || key === "timeoutms") return false;
    if (key === "authmechanism") {
      if (authenticationSeen || !["DEFAULT", "SCRAM-SHA-1", "SCRAM-SHA-256"].includes(value.toUpperCase())) return false;
      authenticationSeen = true;
    }
  }
  return true;
}

export function assertSupportedMongoConnection(uri: string): void {
  if (!isSupportedMongoConnection(uri)) {
    throw new Error("Unsupported MongoDB connection configuration");
  }
}
