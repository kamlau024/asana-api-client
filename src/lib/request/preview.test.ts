import { expect, test } from "vitest";
import { makeEndpoint } from "../../../tests/endpoints";
import { previewCurl } from "./preview";

const e = makeEndpoint({ verb: "GET", bodyKind: "none", path: "/a/{x_gid}/b/{y_gid}" });

test("path values that are still missing stay as named gaps", () => {
  const curl = previewCurl(e, { operationId: "x", path: { y_gid: "{x_gid}" }, query: [] });
  expect(curl).toContain("https://app.asana.com/api/1.0/a/{x_gid}/b/%7Bx_gid%7D");
});

test("an upload shows the chosen file", () => {
  const upload = makeEndpoint({ bodyKind: "multipart", path: "/f" });
  expect(previewCurl(upload, { operationId: "x", path: {}, query: [], body: { parent: "1" } }, "a.png")).toContain(
    "--form 'file=@a.png'",
  );
});
