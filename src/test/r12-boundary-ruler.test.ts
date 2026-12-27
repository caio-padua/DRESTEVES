import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

it("a régua distingue vale de crista e informa ausência de referência", (): void => {
  const result = spawnSync("python3", ["tools/r12/measure-boundary.py", "--self-test"], { encoding: "utf8" });
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain("PASS: valley, ridge, known boundary, absent reference");
});
