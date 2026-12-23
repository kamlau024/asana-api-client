import { expect, test } from "vitest";
import { isCompleteId, plural, withArticle } from "./words";

test.each([
  ["section", "sections"],
  ["story on a task", "stories on a task"],
  ["task in a project", "tasks in a project"],
  ["out-of-office entry", "out-of-office entries"],
  ["timesheet approval status", "timesheet approval statuses"],
])("%s is %s when there are several", (one, many) => expect(plural(one)).toBe(many));

test("uses the article that sounds right", () => {
  expect(["option", "user", "project"].map(withArticle)).toEqual(["an option", "a user", "a project"]);
});

test("knows a complete ID from half a name", () => {
  expect(["123", "12a", "", "me", "a@b.co"].map((text) => isCompleteId(text, false))).toEqual([
    true,
    false,
    false,
    false,
    false,
  ]);
  expect(["123", "me", "a@b.co", "a@b", "Ann"].map((text) => isCompleteId(text, true))).toEqual([
    true,
    true,
    true,
    false,
    false,
  ]);
});
