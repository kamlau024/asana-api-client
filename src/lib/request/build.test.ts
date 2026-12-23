import { describe, expect, test } from "vitest";
import { makeEndpoint } from "../../../tests/endpoints";
import { buildRequest, InvalidPathValue } from "./build";

const BASE = "https://app.asana.com/api/1.0";
const get = makeEndpoint({ verb: "GET", bodyKind: "none", path: "/things/{gid}" });

describe("buildRequest", () => {
  test("fills in the path, encoding anything that would change the URL", () => {
    const r = buildRequest(get, { operationId: "x", path: { gid: "a/b?c" }, query: [["q", "x & y"]] }, "tok", BASE);
    expect(r.url).toBe(`${BASE}/things/a%2Fb%3Fc?q=x+%26+y`);
    expect(r.method).toBe("GET");
    expect(r.body).toBeUndefined();
  });

  test.each([".", "..", "", " "])("refuses %j as a path value", (gid) => {
    expect(() => buildRequest(get, { operationId: "x", path: { gid }, query: [] }, "tok", BASE)).toThrow(
      InvalidPathValue,
    );
  });

  test("sends only the headers the request needs", () => {
    const headers = (bodyKind: "none" | "json" | "multipart") =>
      buildRequest(
        makeEndpoint({ bodyKind }),
        { operationId: "x", path: {}, query: [], body: { data: {} } },
        "tok",
        BASE,
      ).headers;
    const common = [
      ["Authorization", "Bearer tok"],
      ["Accept", "application/json"],
      ["User-Agent", "asana-api-client/0.1"],
    ];
    expect(headers("none")).toEqual(common);
    expect(headers("multipart")).toEqual(common);
    expect(headers("json")).toEqual([...common, ["Content-Type", "application/json"]]);
  });
});
