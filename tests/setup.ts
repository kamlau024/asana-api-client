import { configure } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Waiting stops after one second by default, which is too soon on a busy computer.
configure({ asyncUtilTimeout: 5_000 });

// jsdom has no layout or media queries; components only need these to exist.
if (typeof window !== "undefined") {
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }) as unknown as MediaQueryList;
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.getAnimations ??= () => [];
}

vi.mock("next/navigation", async () => (await import("./navigation")).navigationMock);
