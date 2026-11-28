import { readFile } from "node:fs/promises";
import { request, type IncomingHttpHeaders } from "node:http";
import { join } from "node:path";
import { WebSocket } from "ws";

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

function upgrade(port: number, path: string, headers: Record<string, string>): Promise<number> {
  return new Promise((resolve) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers });
    const done = (status: number) => {
      socket.terminate();
      resolve(status);
    };
    socket.once("unexpected-response", (_request, response) => done(response.statusCode ?? 0));
    socket.once("open", () => done(101));
    socket.once("error", () => done(0));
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
  const live = `/api/recaps/${recapId}/live`;
  await expect("A forwarded request to the live page without the key", 403, "GET", live, remote);
  await expect("A forwarded wake of the live page without the key", 403, "POST", `${live}/wake`, remote);
  const refused = await upgrade(port, `${live}/frame`, remote);
  if (refused !== 403) problems.push(`A forwarded connection to the frame channel without the key was answered ${refused} instead of 403`);
  await expect("A forwarded request to the live page with the cookie", 200, "GET", live, { ...remote, cookie });
  const opened = await upgrade(port, `${live}/frame`, { ...remote, cookie });
  if (opened !== 101) problems.push(`A forwarded connection to the frame channel with the cookie was answered ${opened} instead of opening`);
  await expect("Putting the live page to sleep from another machine with the key", 403, "POST", `${live}/sleep`, { ...remote, cookie });
  log(
    problems.length === 0
      ? "access: forwarded requests need the key, also on the live page and its frame channel, the key link sets the cookie, starting, stopping and putting the live page to sleep stay on this machine"
      : "access: problems found",
  );
  return problems;
}
