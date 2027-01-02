import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useReportDefault } from "./useReportDefault";

it("adopts late metadata once", () => {
  const hook = renderHook(({ date }: { date?: string }) => useReportDefault<string>(undefined, date), { initialProps: { date: undefined as string | undefined } });
  expect(hook.result.current[0]).toBeUndefined();
  hook.rerender({ date: "2026-01-01" });
  hook.rerender({ date: "2026-02-01" });
  expect(hook.result.current[0]).toBe("2026-01-01");
});
it("preserves a saved draft and a deliberate clear during loading", () => {
  const hook = renderHook(({ date }: { date?: string }) => useReportDefault("2025-12-01", date), { initialProps: { date: undefined as string | undefined } });
  expect(hook.result.current[0]).toBe("2025-12-01");
  act(() => hook.result.current[1](""));
  hook.rerender({ date: "2026-02-01" });
  expect(hook.result.current[0]).toBe("");
});
