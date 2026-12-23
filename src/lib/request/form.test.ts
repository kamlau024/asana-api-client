import { describe, expect, test } from "vitest";
import { makeEndpoint, text } from "../../../tests/endpoints";
import type { Param } from "@/lib/spec/types";
import { emptyForm, toRequestInput } from "./form";

const param = (name: string, over: Partial<Param> = {}): Param => ({
  ...text(name),
  in: "query",
  explode: true,
  ...over,
});
const list = (explode: boolean) => param("fields", { explode, schema: { kind: "array", items: { kind: "string" } } });

describe("toRequestInput", () => {
  test("keeps zero and false, and omits cleared query values", () => {
    const e = makeEndpoint({
      verb: "GET",
      bodyKind: "none",
      params: ["limit", "completed", "a", "b", "c"].map((n) => param(n)),
    });
    const { input } = toRequestInput(e, {
      ...emptyForm(),
      query: { limit: 0, completed: false, a: "", b: undefined, c: [] },
    });
    expect(input.query).toEqual([
      ["limit", "0"],
      ["completed", "false"],
    ]);
    expect(input).not.toHaveProperty("body");
  });

  test("joins a list into one value, or repeats it when the spec says explode", () => {
    const run = (explode: boolean) =>
      toRequestInput(makeEndpoint({ params: [list(explode)] }), {
        ...emptyForm(),
        query: { fields: ["name", "notes"] },
      }).input.query;
    expect(run(false)).toEqual([["fields", "name,notes"]]);
    expect(run(true)).toEqual([
      ["fields", "name"],
      ["fields", "notes"],
    ]);
  });

  test("wraps the body in data and prunes empty values at every depth", () => {
    const e = makeEndpoint({ body: ["name", "done", "size", "nested", "tags"].map((n) => text(n)) });
    const { input } = toRequestInput(e, {
      ...emptyForm(),
      body: { name: "A", done: false, size: 0, nested: { x: "", y: { z: [] } }, tags: ["", "t"] },
    });
    expect(input.body).toEqual({ data: { name: "A", done: false, size: 0, tags: ["t"] } });
  });

  test("a JSON endpoint with nothing filled in still sends an envelope", () => {
    expect(toRequestInput(makeEndpoint(), emptyForm()).input.body).toEqual({ data: {} });
  });

  test("multipart fields are sent without an envelope", () => {
    const e = makeEndpoint({ bodyKind: "multipart", body: [text("parent")] });
    expect(toRequestInput(e, { ...emptyForm(), body: { parent: "1" } }).input.body).toEqual({ parent: "1" });
  });

  test("hand-written JSON is sent exactly as written, including null", () => {
    const { input, errors } = toRequestInput(makeEndpoint({ body: [text("name", true)] }), {
      ...emptyForm(),
      body: { name: "ignored" },
      bodyJson: '{"data":{"due_on":null}}',
    });
    expect(input.body).toEqual({ data: { due_on: null } });
    expect(errors).toEqual([]);
  });

  test("invalid JSON is an error", () => {
    const { errors } = toRequestInput(makeEndpoint(), { ...emptyForm(), bodyJson: "{" });
    expect(errors).toEqual([expect.stringMatching(/JSON/)]);
  });

  test("a missing path value blocks sending; other missing required values only warn", () => {
    const e = makeEndpoint({
      path: "/things/{gid}",
      params: [param("gid", { in: "path", required: true }), param("workspace", { required: true })],
      body: [text("name", true)],
    });
    const { errors, warnings } = toRequestInput(e, { ...emptyForm(), path: { gid: "  " } });
    expect(errors).toEqual([expect.stringContaining("gid")]);
    expect(warnings).toEqual([expect.stringContaining("workspace"), expect.stringContaining("name")]);
  });
});
