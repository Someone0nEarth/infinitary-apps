import { createHash } from "node:crypto";
import type { TaskQueryRow } from "../tasks/taskQuery";
import { inTurns, type Parts } from "../turnParts";
import { listJsonSlice } from "./listJson";
import { parseTasksFieldPage, taskFieldBody, tasksFieldPageParts } from "./taskFieldPages";

/** Said for a later page of a field whose text up to there is no longer what earlier pages gave. */
export const fieldPagingRestart = (field: string) =>
  // i18n-exempt: served to the first mate and crew in English
  `Field ${field} changed since its earlier page was read. Read field ${field} from offset 1.`;

/** A digest of a field's text up to character `through`. */
function* fieldDigest(row: TaskQueryRow, field: string, through: number): Parts<string> {
  const value = row[field as keyof TaskQueryRow];
  const text = Array.isArray(value)
    ? yield* listJsonSlice(value, 0, through)
    : (taskFieldBody(value).text ?? "").slice(0, through);
  return createHash("sha256").update(text).digest("base64");
}

/**
 * One tool's field pages, each read from the record as it stands. A later
 * page answers only while the text before it is what the earlier pages gave,
 * so pages of two versions never join; text added at the end reads on.
 */
export function fieldVersions() {
  const given = new Map<string, { through: number; digest: string }>();
  return async (row: TaskQueryRow, field: string, offset: number): Promise<string> => {
    const paged = `${row.task_id} ${field}`;
    const before = offset === 1 ? undefined : given.get(paged);
    if (before && (await inTurns(fieldDigest(row, field, before.through))) !== before.digest)
      return fieldPagingRestart(field);
    const text = await inTurns(tasksFieldPageParts(row, field, offset));
    const through = (parseTasksFieldPage(text)?.nextOffset ?? 1) - 1;
    if (through > (before?.through ?? 0))
      given.set(paged, { through, digest: await inTurns(fieldDigest(row, field, through)) });
    else if (offset === 1) given.delete(paged);
    return text;
  };
}
