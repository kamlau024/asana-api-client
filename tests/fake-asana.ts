import { createServer, type IncomingHttpHeaders, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

/** A local stand-in for Asana. Tests never contact the real API. */
export type RecordedRequest = { method: string; url: string; headers: IncomingHttpHeaders; body: Buffer };

const HEADERS = {
  "content-type": "application/json; charset=UTF-8",
  "x-asana-api-version": "1.1",
  "asana-change": ["name=first;info=https://example.com/1", "name=second;info=https://example.com/2"],
};

function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, HEADERS).end(JSON.stringify(value));
}

const projects = Array.from({ length: 100 }, (_, i) => ({
  gid: String(1000 + i),
  name: `Project ${i + 1}`,
  resource_type: "project",
  owner: { gid: "7", name: i === 99 ? "Zelda" : "Ann" },
}));

const workspaces = [
  { gid: "1", name: "Acme" },
  { gid: "2", name: "Home" },
];
const people = [
  { gid: "7", name: "Ann Tester" },
  { gid: "8", name: "Bob Builder" },
];
const sections = [
  { gid: "2001", name: "To do" },
  { gid: "2002", name: "In progress" },
];

function search(url: string) {
  const { searchParams } = new URL(url, "http://localhost");
  const found = { project: projects, user: people }[searchParams.get("resource_type") ?? ""] ?? [];
  const text = (searchParams.get("query") ?? "").toLowerCase();
  return found.filter((item) => item.name.toLowerCase().includes(text)).map(({ gid, name }) => ({ gid, name }));
}

function respond(req: RecordedRequest, res: ServerResponse) {
  const path = req.url.split("?")[0];
  if (path === "/slow/users/me" || path === "/tasks/slow") {
    setTimeout(() => json(res, 200, { data: { gid: "slow", name: "Slow task" } }), 1500).unref();
    return;
  }
  if (req.headers.authorization === "Bearer invalid-token")
    return json(res, 401, { errors: [{ message: "Not Authorized" }] });
  if (path === "/users/me") return json(res, 200, { data: { gid: "7", name: "Ann Tester", resource_type: "user" } });
  if (path === "/workspaces") return json(res, 200, { data: workspaces, next_page: null });
  if (path === "/workspaces/1/typeahead") return json(res, 200, { data: search(req.url) });
  if (path === "/projects/1000/sections") return json(res, 200, { data: sections, next_page: null });
  if (path === "/projects") return json(res, 200, { data: projects, next_page: null });
  if (path === "/tasks/html") return res.writeHead(502, { "content-type": "text/html" }).end("<h1>Bad gateway</h1>");
  if (path === "/tasks/empty") return res.writeHead(200).end();
  if (path === "/tasks/redirect") return res.writeHead(302, { location: "https://example.com/elsewhere" }).end();
  if (path === "/tasks/huge") return json(res, 200, { data: "x".repeat(5 * 1024 * 1024) });
  if (path === "/tasks/quotes") return json(res, 200, { data: '"'.repeat(1.9 * 1024 * 1024) });
  if (path === "/tasks/404") {
    return json(res, 404, { errors: [{ message: "task: Unknown object: 404", help: "Read the docs on errors" }] });
  }
  if (req.method === "DELETE") return json(res, 200, { data: {} });
  if (path === "/attachments") return json(res, 200, { data: { gid: "9", name: "photo.png" } });
  if (path === "/tasks" && req.method === "POST") {
    const sent = JSON.parse(req.body.toString()) as { data: object };
    return json(res, 201, { data: { gid: "42", ...sent.data } });
  }
  return json(res, 200, { data: { gid: path.split("/").pop(), name: "A task", completed: false } });
}

export async function startFakeAsana(port = 0) {
  const requests: RecordedRequest[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const recorded = { method: req.method!, url: req.url!, headers: req.headers, body: Buffer.concat(chunks) };
      requests.push(recorded);
      respond(recorded, res);
    });
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
