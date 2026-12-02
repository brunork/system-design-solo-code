// src/modules/notifications/internal/render.ts
import { getPublishedEntry } from "../../publishing/index.js"; // allowed: public interface

export async function renderEntryEmail(entryId: string): Promise<{ subject: string; text: string } | null> {
  const entry = await getPublishedEntry(entryId);
  if (!entry) return null;
  return { subject: entry.title, text: entry.bodyMarkdown };
}
