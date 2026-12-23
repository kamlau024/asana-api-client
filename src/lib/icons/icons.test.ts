import { UserMinus, UserPlus } from "lucide-react";
import { describe, expect, test } from "vitest";
import { allEndpoints, findEndpoint, manifest } from "@/lib/spec/load";
import { endpointIcon } from "./endpoints";
import { GROUP_ICONS, groupIcon } from "./groups";

describe("icons", () => {
  test("every group has its own explicit entry", () => {
    expect(manifest.groups.map((g) => g.name).filter((name) => !(name in GROUP_ICONS))).toEqual([]);
  });

  test("endpoint icons follow the thing acted on", () => {
    expect(endpointIcon(findEndpoint("addFollowersForTask")!)).toBe(UserPlus);
    expect(endpointIcon(findEndpoint("removeFollowerForTask")!)).toBe(UserMinus);
  });

  test("an endpoint with no special object uses its group's icon", () => {
    expect(endpointIcon(findEndpoint("getJob")!)).toBe(groupIcon("Jobs"));
  });

  test("every endpoint has an icon", () => {
    expect(allEndpoints.filter((e) => !endpointIcon(e))).toEqual([]);
  });
});
