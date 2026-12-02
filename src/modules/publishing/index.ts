// src/modules/publishing/index.ts
// The publishing module's public interface. Other modules import only this file.
export type { PublishedEntry } from "./internal/types.js";
export { getPublishedEntry, listLatestPublished } from "./internal/queries.js";
export { publishEntry } from "./internal/publish.js";
