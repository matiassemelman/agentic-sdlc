import { describe, expect, it, vi } from "vitest";

// The build prerenders any page that does not ask for a request; a prerender would read GitHub (STAGE-003-002).
describe("the pages that read GitHub", () => {
  it("are rendered on every request, and importing them reads nothing", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const home = await import("./page");
    const run = await import("./runs/[number]/page");
    expect(home.dynamic).toBe("force-dynamic");
    expect(run.dynamic).toBe("force-dynamic");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
