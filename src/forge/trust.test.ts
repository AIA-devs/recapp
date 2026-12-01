import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { prLink } from "../pr.js";
import { safeFetcher, type RawFetch, type RawResponse } from "./http.js";
import { readers, readLink } from "./index.js";
import { trustedFrom } from "./mcp.js";
import { fakeFetcher } from "./testing.js";
import { gitlabHostsFile, trustedGitlabHosts } from "./trust.js";

const remotes = "origin\tgit@work-gitlab:src/app.git (fetch)\nhub\thttps://github.com/acme/shop.git (fetch)\n";
const runner = async (bin: string, args: string[]) => {
  if (bin === "git") return remotes;
  return args[1] === "work-gitlab" ? "hostname gitlab.work.example\n" : `hostname ${args[1]}\n`;
};

test("trusted GitLab hosts are the project's remotes through their ssh aliases, the lines of ~/.recapp/gitlab-hosts and RECAPP_GITLAB_HOSTS", async () => {
  const home = mkdtempSync(join(tmpdir(), "recapp-trust-"));
  writeFileSync(gitlabHostsFile(home), "# where my merge requests live\nmidgpt.ai\n\n  gitlab.example.com:8443  \n");
  const trusted = await trustedGitlabHosts("/p", { RECAPP_GITLAB_HOSTS: "lab.one.example, lab.two.example" }, home, runner);
  for (const host of ["work-gitlab", "gitlab.work.example", "github.com", "midgpt.ai", "gitlab.example.com", "lab.one.example", "lab.two.example"]) assert.ok(trusted.has(host), host);
  assert.equal(trusted.has("evil.example"), false);
  assert.equal(gitlabHostsFile("/home/me/.recapp"), "/home/me/.recapp/gitlab-hosts");
});

test("the GitLab token goes only to a trusted host; an untrusted one is read without it, and its refusal says how to trust it", async () => {
  const { fetcher, calls } = fakeFetcher((_url, headers) => (headers["private-token"] ? { status: 200, body: "{}" } : { status: 404, body: "{}" }));
  const readerFor = readers({ cwd: "/", env: { GITLAB_TOKEN: "glpat-secret" }, fetcher, trusted: new Set(["midgpt.ai"]), home: "/home/me/.recapp" });
  await readLink(prLink("https://midgpt.ai.evil.io/a/b/-/merge_requests/3")!, readerFor).catch((error: Error) => {
    assert.equal(
      error.message,
      'RECAPP cannot read the merge request !3 https://midgpt.ai.evil.io/a/b/-/merge_requests/3: GitLab answered 404. RECAPP sends its GitLab token only to hosts it trusts, and midgpt.ai.evil.io is not one of them, so it read without a token. To trust it, add the line "midgpt.ai.evil.io" to /home/me/.recapp/gitlab-hosts (or set RECAPP_GITLAB_HOSTS=midgpt.ai.evil.io), then start the recap again.',
    );
  });
  assert.equal(calls[0]?.headers["private-token"], undefined);
  await readLink(prLink("https://midgpt.ai/a/b/-/merge_requests/3")!, readerFor).catch(() => undefined);
  assert.equal(calls[1]?.headers["private-token"], "glpat-secret");
  assert.match(calls[1]?.url ?? "", /^https:\/\/midgpt\.ai\/api\/v4\//);
});

test("the tool server trusts only the hosts its spawner names", () => {
  assert.deepEqual([...trustedFrom("midgpt.ai, Gitlab.Example.com,,bad host")], ["midgpt.ai", "gitlab.example.com"]);
  assert.deepEqual([...trustedFrom(undefined)], []);
});

function raw(routes: Record<string, { status: number; location?: string }>, seen: [string, Record<string, string>][]): RawFetch {
  return async (url, init) => {
    seen.push([url, init.headers]);
    const route = routes[url] ?? { status: 200 };
    const response: RawResponse = { ok: route.status < 300, status: route.status, text: async () => "body", headers: { get: (name) => (name === "location" ? (route.location ?? null) : null) } };
    return response;
  };
}

test("a redirect keeps the token on the same origin and drops it for another", async () => {
  const seen: [string, Record<string, string>][] = [];
  const fetcher = safeFetcher(
    raw(
      {
        "https://midgpt.ai/api/v4/a": { status: 301, location: "/api/v4/b" },
        "https://midgpt.ai/api/v4/b": { status: 302, location: "https://storage.example/blob?sig=1" },
      },
      seen,
    ),
  );
  const response = await fetcher("https://midgpt.ai/api/v4/a", { headers: { "private-token": "glpat-secret", authorization: "Bearer x", accept: "application/json" } });
  assert.equal(response.status, 200);
  assert.deepEqual(
    seen.map(([url, headers]) => [url, headers["private-token"] ?? null, headers.authorization ?? null, headers.accept]),
    [
      ["https://midgpt.ai/api/v4/a", "glpat-secret", "Bearer x", "application/json"],
      ["https://midgpt.ai/api/v4/b", "glpat-secret", "Bearer x", "application/json"],
      ["https://storage.example/blob?sig=1", null, null, "application/json"],
    ],
  );
  const looping = safeFetcher(raw({ "https://a.example/x": { status: 302, location: "https://a.example/x" } }, []));
  await assert.rejects(looping("https://a.example/x", { headers: {} }), /too many redirects/);
  const elsewhere = safeFetcher(raw({ "https://a.example/x": { status: 302, location: "file:///etc/passwd" } }, []));
  await assert.rejects(elsewhere("https://a.example/x", { headers: {} }), /not http/);
});
