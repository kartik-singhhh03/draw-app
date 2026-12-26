// This module runs once per page load, so every tab gets its own client ID.
// The ID is deliberately not saved: a reload that kept the old client ID but
// restarted the counter would reuse stroke IDs.
const clientId = crypto.randomUUID();
let counter = 0;

/** Returns "clientId:1", then "clientId:2", and so on. */
export function createStrokeId(): string {
  counter += 1;
  return `${clientId}:${counter}`;
}
