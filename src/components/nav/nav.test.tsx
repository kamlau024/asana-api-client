import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { location, router } from "../../../tests/navigation";
import { Providers } from "@/components/shell/Providers";
import { manifest } from "@/lib/spec/load";
import { ApiNav } from "./ApiNav";
import { ResizablePanel } from "./ResizablePanel";

beforeEach(() => {
  localStorage.clear();
  act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
  location.pathname = "/";
  vi.clearAllMocks();
});

const renderNav = (onNavigate = () => {}) =>
  render(
    <Providers>
      <ApiNav onNavigate={onNavigate} />
    </Providers>,
  );
const rows = () => screen.getAllByRole("row");
const row = (name: string | RegExp) => screen.getByRole("row", { name });
const search = () => screen.getByRole("searchbox", { name: "Filter API resources" });

describe("ApiNav", () => {
  test("shows the title, then the search, then the tree of 59 groups", () => {
    renderNav();
    const title = screen.getByRole("heading", { name: "API Resources" });
    const tree = screen.getByRole("treegrid", { name: "API Resources" });
    expect(title.compareDocumentPosition(search())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(search().compareDocumentPosition(tree)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(rows()).toHaveLength(59);
  });

  test("one button expands every group, then collapses them", async () => {
    renderNav();
    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));
    expect(rows()).toHaveLength(59 + 311);
    expect(screen.queryByRole("button", { name: "Expand all" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(rows()).toHaveLength(59);
    expect(screen.getByRole("button", { name: "Expand all" })).toHaveFocus();
  });

  test("the button expands the rest when only some groups are open", async () => {
    renderNav();
    await userEvent.click(row(/^Jobs/));
    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));
    expect(rows()).toHaveLength(59 + 311);
  });

  test("while searching, the button works on the matches", async () => {
    renderNav();
    await userEvent.click(search());
    await userEvent.paste("getTaskForCustomID");
    await waitFor(() => expect(rows()).toHaveLength(2));
    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(rows()).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));
    expect(rows()).toHaveLength(2);
  });

  test("the info button shows the totals for the whole API, also while searching", async () => {
    renderNav();
    await userEvent.click(search());
    await userEvent.paste("getTaskForCustomID");
    await userEvent.click(screen.getByRole("button", { name: "About API Resources" }));
    const popup = await screen.findByRole("dialog", { name: "API Resources" });
    const total = (name: string) => within(popup).getByText(name).nextElementSibling;
    expect(total("Groups")).toHaveTextContent(/^59$/);
    expect(total("Endpoints")).toHaveTextContent(/^311$/);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("clicking a group opens it, and clicking an endpoint goes to its page", async () => {
    const onNavigate = vi.fn();
    renderNav(onNavigate);
    await userEvent.click(row(/^Jobs/));
    await userEvent.click(row(/Get a job by id/));
    expect(router.push).toHaveBeenCalledWith("/endpoints/jobs/getJob", undefined);
    expect(onNavigate).toHaveBeenCalled();
  });

  test("searching opens matches, and clearing restores what was open", async () => {
    renderNav();
    await userEvent.click(row(/^Jobs/));
    await userEvent.click(search());
    await userEvent.paste("getTaskForCustomID");
    await waitFor(() => expect(rows()).toHaveLength(2));
    await userEvent.clear(search());
    await waitFor(() => expect(rows()).toHaveLength(59 + 1));
    expect(row(/Get a job by id/)).toBeInTheDocument();
  });

  test("says so when nothing matches", async () => {
    renderNav();
    await userEvent.click(search());
    await userEvent.paste("zebra");
    expect(await screen.findByText(/No endpoints match/)).toBeInTheDocument();
  });

  test("marks the current endpoint and opens its group", () => {
    location.pathname = "/endpoints/jobs/getJob";
    renderNav();
    const marked = document.querySelectorAll('[aria-current="page"]');
    expect(marked).toHaveLength(1);
    expect(row(/Get a job by id/)).toContainElement(marked[0] as HTMLElement);
  });

  test("scrolls the current endpoint into view when the page opens", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    location.pathname = "/endpoints/workspaces/getWorkspaces";
    renderNav();
    expect(scroll.mock.contexts).toEqual([document.querySelector('[aria-current="page"]')]);
    scroll.mockRestore();
  });

  test("works from the keyboard", async () => {
    renderNav();
    act(() => rows()[0].focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(rows().length).toBeGreaterThan(59);
    await userEvent.keyboard("{ArrowDown}");
    expect(row(/Get access requests/)).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(router.push).toHaveBeenCalledWith("/endpoints/access-requests/getAccessRequests", undefined);
  });
});

describe("pinned groups", () => {
  const pin = (name: string) => screen.getByRole("button", { name: `Pin ${name}` });
  const section = () => screen.queryByRole("region", { name: "Pinned" });
  const namesIn = (tree: string) =>
    within(screen.getByRole("treegrid", { name: tree }))
      .getAllByRole("row")
      .map((r) => r.getAttribute("aria-label")!.split(",")[0]);

  test("there is no section until something is pinned", () => {
    renderNav();
    expect(section()).toBeNull();
    expect(pin("Jobs")).toHaveAttribute("aria-pressed", "false");
  });

  test("pinning moves groups to the top, in alphabetical order, without opening them", async () => {
    renderNav();
    for (const name of ["Tasks", "Jobs", "Projects"]) await userEvent.click(pin(name));
    expect(namesIn("Pinned")).toEqual(["Jobs", "Projects", "Tasks"]);
    expect(namesIn("API Resources")).toHaveLength(56);
    expect(namesIn("API Resources")).not.toContain("Jobs");
    const main = screen.getByRole("treegrid", { name: "API Resources" });
    expect(section()!.compareDocumentPosition(main)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(pin("Jobs")).toHaveAttribute("aria-pressed", "true");
  });

  test("the same button unpins, and the section goes with the last one", async () => {
    renderNav();
    await userEvent.click(pin("Tasks"));
    await userEvent.click(pin("Jobs"));
    await userEvent.click(pin("Tasks"));
    expect(namesIn("Pinned")).toEqual(["Jobs"]);
    await userEvent.click(pin("Jobs"));
    expect(section()).toBeNull();
    expect(namesIn("API Resources")).toHaveLength(59);
    expect(namesIn("API Resources")).toEqual([...manifest.groups.map((g) => g.name)]);
  });

  test("Clear unpins them all", async () => {
    renderNav();
    await userEvent.click(pin("Tasks"));
    await userEvent.click(pin("Jobs"));
    await userEvent.click(within(section()!).getByRole("button", { name: "Clear pinned groups" }));
    expect(section()).toBeNull();
    expect(namesIn("API Resources")).toHaveLength(59);
    expect(pin("Jobs")).toHaveFocus();
  });

  test("a group stays open or closed when it moves, and opens in either place", async () => {
    renderNav();
    await userEvent.click(row(/^Jobs/));
    await userEvent.click(pin("Jobs"));
    expect(within(section()!).getByRole("row", { name: /Get a job by id/ })).toBeInTheDocument();
    await userEvent.click(row(/^Tasks,/));
    expect(within(section()!).getAllByRole("row")).toHaveLength(2);
    await userEvent.click(row(/^Jobs/));
    expect(within(section()!).getAllByRole("row")).toHaveLength(1);
    expect(row(/Get multiple tasks/)).toBeInTheDocument();
  });

  test("searching filters the pinned groups too", async () => {
    renderNav();
    await userEvent.click(pin("Jobs"));
    await userEvent.click(search());
    await userEvent.paste("getTaskForCustomID");
    await waitFor(() => expect(section()).toBeNull());
    await userEvent.clear(search());
    await userEvent.paste("getJob");
    await waitFor(() => expect(namesIn("Pinned")[0]).toBe("Jobs"));
    expect(screen.queryByText(/No endpoints match/)).toBeNull();
  });

  test("they are remembered", async () => {
    const { unmount } = renderNav();
    await userEvent.click(pin("Jobs"));
    unmount();
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
    renderNav();
    expect(namesIn("Pinned")).toEqual(["Jobs"]);
  });

  test("work from the keyboard, and focus follows the group", async () => {
    renderNav();
    act(() => row(/^Jobs/).focus());
    await userEvent.keyboard("{ArrowLeft}");
    expect(pin("Jobs")).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(namesIn("Pinned")).toEqual(["Jobs"]);
    expect(pin("Jobs")).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(section()).toBeNull();
    expect(pin("Jobs")).toHaveFocus();
  });
});

describe("ResizablePanel", () => {
  const setup = () => {
    const onChange = vi.fn();
    render(
      <ResizablePanel label="Resize navigation" width={320} min={240} max={560} onChange={onChange}>
        x
      </ResizablePanel>,
    );
    return { onChange, handle: screen.getByRole("separator", { name: "Resize navigation" }) };
  };

  test("arrow keys, Home and End change the width", async () => {
    const { onChange, handle } = setup();
    expect(handle).toHaveAttribute("aria-valuenow", "320");
    act(() => handle.focus());
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}{Home}{End}");
    expect(onChange.mock.calls.flat()).toEqual([336, 304, 240, 560]);
  });

  test("dragging changes the width by the distance moved", () => {
    const { onChange, handle } = setup();
    handle.setPointerCapture = () => {};
    handle.hasPointerCapture = () => true;
    fireEvent(handle, new MouseEvent("pointerdown", { clientX: 320, bubbles: true }));
    fireEvent(handle, new MouseEvent("pointermove", { clientX: 400, bubbles: true }));
    expect(onChange).toHaveBeenLastCalledWith(400);
  });
});
