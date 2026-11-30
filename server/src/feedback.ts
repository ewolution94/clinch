/**
 * The forwarder for feedback: the button's script and the reports people send from it, relayed to
 * Dashboard (plans/feedback.md in the workspace; ported from .claude/skills/add-feedback's
 * feedback.mjs, the way census.ts was ported). No dependencies.
 *
 * GET /_f.js goes to Dashboard's /v1/feedback.js and POST /_f to /v1/feedback, both on this origin,
 * so the CSP stays 'self'. The report goes on with X-Site naming this app and X-Client, a salted
 * hash of the sender's address for Dashboard's rate limit; the address itself never leaves this
 * process. Here as there: JSON only, 16 KB at most, five reports per sender in ten minutes.
 *
 * Without a target (local runs, CI) or with Dashboard down, /_f.js is an empty script, so the button
 * simply doesn't appear and nothing fails in the console; a report gets a 503 or 502, and the button
 * keeps the text.
 */
import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

const MAX_BODY = 16 * 1024;
const PER_SENDER = 5;
const WINDOW = 10 * 60_000;

export interface FeedbackOptions {
  /** Dashboard's apps' port, e.g. http://dashboard:8081 (DASHBOARD_URL); empty turns it off. */
  target?: string;
  site: string;
  timeout?: number;
}

/** Resolves true when the request was one of ours and has been answered. */
export function createFeedback({ target, site, timeout = 5000 }: FeedbackOptions) {
  const salt = randomBytes(16);
  /** Senders' recent reports, in memory only. */
  const recent = new Map<string, number[]>();

  function tooMany(sender: string): boolean {
    const now = Date.now();
    const times = (recent.get(sender) ?? []).filter((t) => now - t < WINDOW);
    if (times.length >= PER_SENDER) return true;
    times.push(now);
    recent.set(sender, times);
    if (recent.size > 5000) for (const [key, list] of recent) if (now - list[list.length - 1]! > WINDOW) recent.delete(key);
    return false;
  }

  const emptyScript = (res: ServerResponse, method: string | undefined) =>
    res
      .writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" })
      .end(method === "HEAD" ? undefined : "");

  return async function feedback(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname !== "/_f" && pathname !== "/_f.js") return false;

    if (pathname === "/_f.js") {
      if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end(), true;
      if (!target) return emptyScript(res, req.method), true;
      try {
        const ifNoneMatch = req.headers["if-none-match"];
        const headers: Record<string, string> = typeof ifNoneMatch === "string" ? { "if-none-match": ifNoneMatch } : {};
        const upstream = await fetch(new URL("/v1/feedback.js", target), { headers, signal: AbortSignal.timeout(timeout) });
        if (upstream.status !== 200 && upstream.status !== 304) return emptyScript(res, req.method), true;
        const out: Record<string, string> = {
          "content-type": "text/javascript; charset=utf-8",
          "cache-control": "no-cache",
          "x-content-type-options": "nosniff",
        };
        const etag = upstream.headers.get("etag");
        if (etag) out.etag = etag;
        const body = upstream.status === 200 && req.method !== "HEAD" ? Buffer.from(await upstream.arrayBuffer()) : undefined;
        res.writeHead(upstream.status, out).end(body);
      } catch {
        if (!res.headersSent) emptyScript(res, req.method);
      }
      return true;
    }

    if (req.method !== "POST") return res.writeHead(405).end(), true;
    if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) return json(res, 415, { error: "json-only" }), true;
    const body = await readBody(req, MAX_BODY);
    if (body === null) return json(res, 413, { error: "too-large" }), true;
    const address = String(req.headers["cf-connecting-ip"] ?? req.socket.remoteAddress ?? "").replace(/^::ffff:/, "");
    const sender = createHash("sha256").update(salt).update(address).digest("base64url").slice(0, 22);
    if (tooMany(sender)) return json(res, 429, { error: "slow-down" }), true;
    if (!target) return json(res, 503, { error: "off" }), true;
    try {
      const upstream = await fetch(new URL("/v1/feedback", target), {
        method: "POST",
        headers: { "content-type": "application/json", "x-site": site, "x-client": sender },
        body: new Uint8Array(body),
        signal: AbortSignal.timeout(timeout),
      });
      res
        .writeHead(upstream.status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" })
        .end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      if (!res.headersSent) json(res, 502, { error: "unavailable" });
    }
    return true;
  };
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }).end(JSON.stringify(body));
}

/** The whole body, or null once it passes `limit` bytes. */
function readBody(req: IncomingMessage, limit: number): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        req.removeAllListeners("data");
        req.resume();
        resolve(null);
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
