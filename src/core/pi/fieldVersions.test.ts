import { expect, it } from "vitest";
import type { TaskQueryResult } from "../tasks/taskQuery";
import { fieldPagingRestart } from "./fieldVersions";
import { parseTasksFieldPage, tasksReadWords } from "./taskTools";

// INF-24861: "a page read after the record changed must say so and never
// join two versions". The rule: the pages of one field, read in order, join
// into the field as it stands at the last page, or a page says it changed.

/** A small seeded generator (mulberry32), so every run tries the same cases. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Decision = { card: string; choice: string };
const line = (index: number) => `Check ${index}: the legend stays below the title. `;
const decision = (index: number): Decision => ({ card: `card-${index}`, choice: line(index) });

it("joins a field's pages from one version, or says the field changed", async () => {
  const random = seededRandom(3693);
  const seen = { whole: 0, grown: 0, restarted: 0 };
  for (let round = 0; round < 120; round += 1) {
    const listed = random() < 0.5;
    const size = 1_500 + Math.floor(random() * 2_500);
    const entries = Array.from({ length: size }, (_, index) => index);
    const value = () => (listed ? entries.map(decision) : entries.map(line).join(""));
    const whole = () => (listed ? JSON.stringify(value()) : (value() as string));
    const read = tasksReadWords(
      async () =>
        ({
          rows: [{ task_id: "t1", key: "MTR-1", decisions: value() }],
          total: 1,
        }) as unknown as TaskQueryResult,
    );
    let joined = "";
    let grew = false;
    for (let offset = 1; ; ) {
      const text = await read({ key: "MTR-1", field: "decisions", offset });
      if (!whole().startsWith(joined)) {
        expect(text).toBe(fieldPagingRestart("decisions"));
        // Asked again without going back, it says so again rather than going on.
        expect(await read({ key: "MTR-1", field: "decisions", offset })).toBe(text);
        const again = parseTasksFieldPage(
          await read({ key: "MTR-1", field: "decisions", offset: 1 }),
        );
        expect(whole().startsWith(again?.text ?? "none")).toBe(true);
        seen.restarted += 1;
        break;
      }
      const page = parseTasksFieldPage(text);
      joined += page?.text ?? "";
      if (!page?.nextOffset) {
        expect(joined).toBe(whole());
        seen[grew ? "grown" : "whole"] += 1;
        break;
      }
      offset = page.nextOffset;
      const change = random();
      if (change < 0.2) {
        entries[Math.floor(random() * entries.length)] = 9_000 + round;
      } else if (change < 0.3) {
        entries.unshift(9_000 + round);
      } else if (change < 0.45) {
        entries.push(9_000 + round);
        grew = true;
      }
    }
  }
  // Every way a read can end was tried.
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(5);
}, 60_000);
