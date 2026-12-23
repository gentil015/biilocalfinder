/**
 * BullMQ rejects custom job ids containing `:` (its Redis key separator), and
 * our dedupe keys are written as `booking:<id>:<event>`. The mapping is
 * one-to-one for those keys, so de-duplication still works.
 */
export function toJobId(key: string): string {
  return key.replace(/:/g, '.');
}
