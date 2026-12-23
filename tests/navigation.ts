import { vi } from "vitest";

/** Stands in for the Next.js router, which only exists inside a running app. */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
};
export const location = { pathname: "/" };

export const navigationMock = {
  useRouter: () => router,
  usePathname: () => location.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
};
