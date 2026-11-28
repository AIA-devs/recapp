import { readFile } from "node:fs/promises";
import { request, type IncomingHttpHeaders } from "node:http";
import { join } from "node:path";

interface Reply {
  status: number;
  headers: IncomingHttpHeaders;
}

function send(port: number, method: string, path: string, headers: Record<string, string>, body?: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const outgoing = request({ host: "127.0.0.1", port, method, path, headers: body === undefined ? headers : { ...headers, "content-type": "application/json" } }, (res) => {
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers }));
    });
    outgoing.on("error", reject);
    outgoing.setTimeout(10_000, () => outgoing.destroy(new Error(`${method} ${path} did not answer`)));
    outgoing.end(body);
  });
}

export async function checkAccess(port: number, home: string, recapId: string, log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const key = (await readFile(join(home, "viewer-key"), "utf8")).trim();
  const cookie = `recapp_key_${port}=${key}`;
  const host = `127.0.0.1:${port}`;
  const remote = { host, "x-forwarded-for": "203.0.113.9" };
  const expect = async (what: string, wanted: number, method: string, path: string, headers: Record<string, string>, body?: string): Promise<Reply> => {
    const reply = await send(port, method, path, headers, body);
    if (reply.status !== wanted) problems.push(`${what}: ${method} ${path} answered ${reply.status} instead of ${wanted}`);
    return reply;
  };

  await expect("This machine without the key", 200, "GET", `/api/recaps/${recapId}`, { host });
  await expect("A forwarded request without the key", 403, "GET", `/api/recaps/${recapId}`, remote);
  await expect("A forwarded request without the key", 403, "GET", `/api/recaps/${recapId}/questions`, remote);
  await expect("An unknown host name", 403, "GET", `/api/recaps/${recapId}`, { host: "rebound.example" });
  const admitted = await expect("The link with the key", 303, "GET", `/r/${recapId}?k=${key}`, remote);
  const setCookie = String(admitted.headers["set-cookie"] ?? "");
  if (admitted.headers.location !== `/r/${recapId}`) problems.push(`The link with the key redirected to ${admitted.headers.location ?? "nowhere"} instead of /r/${recapId}`);
  if (!setCookie.startsWith(`${cookie};`) || !/HttpOnly/.test(setCookie) || !/SameSite=Strict/.test(setCookie)) {
    problems.push(`The link with the key set the cookie "${setCookie.replace(key, "<key>")}"`);
  }
  await expect("A forwarded request with the cookie", 200, "GET", `/api/recaps/${recapId}`, { ...remote, cookie });
  await expect("A forwarded request with the cookie", 200, "GET", `/r/${recapId}`, { ...remote, cookie });
  await expect("A forwarded request with the key as a header", 200, "GET", `/api/recaps/${recapId}/questions`, { ...remote, authorization: `Bearer ${key}` });
  await expect("Starting a recap from another machine with the key", 403, "POST", "/api/recaps", { ...remote, cookie }, "{}");
  await expect("Stopping RECAPP from another machine with the key", 403, "POST", "/api/shutdown", { ...remote, cookie }, "{}");
  await expect("Stopping RECAPP through a proxy that says Via", 403, "POST", "/api/shutdown", { host, via: "1.1 proxy", cookie }, "{}");
  log(problems.length === 0 ? "access: forwarded requests need the key, the key link sets the cookie, starting and stopping stay on this machine" : "access: problems found");
  return problems;
}
