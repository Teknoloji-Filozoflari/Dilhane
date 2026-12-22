// Where the person's own English Desk server is. Shared by the desktop app and
// the Android app, so both accept and refuse the same addresses. Written
// without `URL`, which React Native only partly implements.
export const DEFAULT_PORT = 8081;

const ADDRESS =
  /^(?:(https?):\/\/)?(\[[0-9a-f:]+\]|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::(\d{1,5}))?(?:[/?#].*)?$/;

// Addresses that stay inside the home or office network, on this device or in
// a private tunnel (Tailscale), where a plain http address is acceptable.
export function isPrivateHost(host: string): boolean {
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (parts) {
    const [a, b] = [Number(parts[1]), Number(parts[2])];
    return (
      a === 10 ||
      a === 127 ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (host.startsWith("[")) return /^\[(::1\]|f[cd]|fe[89ab])/.test(host);
  return (
    /^[a-z][a-z0-9-]*$/.test(host) ||
    /\.(local|lan|internal|home\.arpa|ts\.net)$/.test(host)
  );
}

// Returns the origin ("https://desk.example.com") or throws a message that can
// be shown as is.
export function parseServerAddress(text: string): string {
  const match = ADDRESS.exec(text.trim().toLowerCase());
  const port = match?.[3] ? Number(match[3]) : 0;
  if (!match || port > 65535 || match[2].includes(".."))
    throw new Error(
      "Adres anlaşılamadı. Örnek: 192.168.1.20:8081 ya da https://defter.ornek.com",
    );
  const [, scheme, host] = match;
  const local = isPrivateHost(host);
  if (scheme === "http" && !local)
    throw new Error(
      "İnternetteki bir sunucuya şifresiz (http) bağlanılmaz; parolan ve defterin yolda okunabilir. https:// ile başlayan adresi kullan.",
    );
  const protocol = scheme ?? (local ? "http" : "https");
  // Typed without a scheme, a home address means the port the server uses.
  const effective = port || (!scheme && local ? DEFAULT_PORT : 0);
  const usual = protocol === "https" ? 443 : 80;
  return `${protocol}://${host}${effective && effective !== usual ? `:${effective}` : ""}`;
}

type Reply = {
  status: number;
  headers: { get: (name: string) => string | null };
  json: () => Promise<unknown>;
};
type Request = (
  url: string,
  init: {
    cache: "no-store";
    credentials: "omit";
    redirect: "error";
    signal: AbortSignal;
  },
) => Promise<Reply>;

// Asks the address whether it is an English Desk server that accepts this
// address, before anything is stored. Throws a message that says what to fix.
export async function checkServer(
  origin: string,
  request: Request,
  timeout = 10_000,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    let reply: Reply;
    try {
      reply = await request(`${origin}/api/notebook/revision`, {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
      });
    } catch {
      throw new Error(
        `${origin} adresine ulaşılamadı. Sunucunun açık olduğunu, adresi ve bu cihazın aynı ağda olduğunu kontrol et.`,
      );
    }
    if (
      reply.status === 401 &&
      reply.headers.get("x-english-desk-login") === "required"
    )
      return;
    if (reply.status === 403)
      throw new Error(
        `Sunucu yanıt verdi ama ${origin} adresini tanımıyor. Bu adresi sunucudaki ENGLISH_DESK_PUBLIC_ORIGINS ayarına ekleyip sunucuyu yeniden başlat.`,
      );
    const body = await reply.json().catch(() => null);
    if (
      reply.status === 200 &&
      !!body &&
      typeof body === "object" &&
      "revision" in body
    )
      return;
    throw new Error(
      `${origin} adresinde güncel bir English Desk sunucusu bulunamadı. Adresi ve sunucunun sürümünü kontrol et.`,
    );
  } finally {
    clearTimeout(timer);
  }
}

// Which notebook an app opens: the one on the device itself (the default) or
// the one on the person's own server.
export type Connection = { mode: "local" | "server"; origin: string };
export const LOCAL: Connection = Object.freeze({ mode: "local", origin: "" });

// A damaged setting falls back to the notebook on the device. The remembered
// address is kept in local mode, so switching back needs no typing.
export function parseConnection(text: string | null): Connection {
  try {
    const value = JSON.parse(text ?? "");
    const origin = value.origin ? parseServerAddress(String(value.origin)) : "";
    return {
      mode: value.mode === "server" && origin ? "server" : "local",
      origin,
    };
  } catch {
    return LOCAL;
  }
}

// "http://192.168.1.2" must not match "http://192.168.1.20".
export const isSameOrigin = (url: string, origin: string): boolean =>
  url === origin || url.startsWith(origin + "/");
