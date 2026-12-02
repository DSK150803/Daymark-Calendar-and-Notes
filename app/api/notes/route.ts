import { env } from "cloudflare:workers";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type DbRow = { id: string; date_key: string; payload: string; version: number; deleted: number };
type Note = {
  id: string; title: string; tabName: string; type: "quick" | "mom"; html: string;
  meeting: { title: string; time: string; attendees: string[]; actions: { text: string; assignee: string; done: boolean }[] };
  createdAt: number; updatedAt: number;
};

const json = (data: unknown, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const shortText = (value: unknown, max: number) => typeof value === "string" && value.length <= max ? value : null;
const validId = (value: unknown) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}
function normalizeNote(value: unknown): Note | null {
  if (!isObject(value) || !validId(value.id) || (value.type !== "quick" && value.type !== "mom")) return null;
  const title = shortText(value.title, 500), tabName = shortText(value.tabName, 500), html = shortText(value.html, 250_000);
  if (title === null || tabName === null || html === null) return null;
  const meeting = isObject(value.meeting) ? value.meeting : {};
  const meetingTitle = shortText(meeting.title ?? "", 500), time = shortText(meeting.time ?? "", 40);
  if (meetingTitle === null || time === null || !Array.isArray(meeting.attendees) || !Array.isArray(meeting.actions)) return null;
  if (meeting.attendees.length > 500 || meeting.actions.length > 1000) return null;
  const attendees = meeting.attendees.map(person => shortText(person, 200));
  const actions = meeting.actions.map(action => {
    if (!isObject(action)) return null;
    const text = shortText(action.text ?? "", 2000), assignee = shortText(action.assignee ?? "", 200);
    return text === null || assignee === null ? null : { text, assignee, done: action.done === true };
  });
  if (attendees.includes(null) || actions.includes(null)) return null;
  const now = Date.now();
  const createdAt = typeof value.createdAt === "number" && Number.isSafeInteger(value.createdAt) ? value.createdAt : now;
  const updatedAt = typeof value.updatedAt === "number" && Number.isSafeInteger(value.updatedAt) ? value.updatedAt : now;
  return {
    id: value.id as string, title, tabName, type: value.type, html,
    meeting: { title: meetingTitle, time, attendees: attendees as string[], actions: actions as Note["meeting"]["actions"] },
    createdAt, updatedAt,
  };
}
function currentRow(db: D1Database, id: string) {
  return db.prepare("SELECT id, date_key, payload, version, deleted FROM daymark_notes WHERE id = ?").bind(id).first<DbRow>();
}
function publicRow(row: DbRow | null) {
  return row && { id: row.id, date: row.date_key, note: row.deleted ? null : JSON.parse(row.payload), version: row.version, deleted: !!row.deleted };
}

export async function GET() {
  if (!env.DB) return json({ error: "Shared storage unavailable" }, 503);
  try {
    const result = await env.DB.prepare("SELECT id, date_key, payload, version, deleted FROM daymark_notes ORDER BY date_key, id").all<DbRow>();
    return json({ rows: result.results.map(row => publicRow(row)) });
  } catch (error) { console.error("Daymark shared read failed", error); return json({ error: "Shared storage unavailable" }, 503); }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Forbidden" }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON required" }, 415);
  if (!env.DB) return json({ error: "Shared storage unavailable" }, 503);
  const raw = await request.text();
  if (raw.length > 3_000_000) return json({ error: "Request too large" }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!isObject(body)) return json({ error: "Invalid request" }, 400);
  const db = env.DB;
  try {
    if (body.kind === "import") {
      if (!Array.isArray(body.notes) || body.notes.length > 10) return json({ error: "Invalid import batch" }, 400);
      const entries = body.notes.map(entry => {
        if (!isObject(entry) || !validDate(entry.date)) return null;
        const note = normalizeNote(entry.note);
        return note ? { date: entry.date, note } : null;
      });
      if (entries.includes(null)) return json({ error: "Invalid note in import" }, 400);
      const statements = (entries as { date: string; note: Note }[]).map(({ date, note }) => db.prepare(
        "INSERT OR IGNORE INTO daymark_notes (id, date_key, payload, version, deleted, updated_at) VALUES (?, ?, ?, 1, 0, ?)"
      ).bind(note.id, date, JSON.stringify(note), Date.now()));
      const results = statements.length ? await db.batch(statements) : [];
      return json({ imported: results.reduce((sum, result) => sum + (result.meta.changes || 0), 0) });
    }
    if (body.kind === "save") {
      if (!validDate(body.date) || !Number.isSafeInteger(body.baseVersion) || (body.baseVersion as number) < 0) return json({ error: "Invalid save" }, 400);
      const note = normalizeNote(body.note);
      if (!note) return json({ error: "Invalid note" }, 400);
      const base = body.baseVersion as number;
      const result = base === 0
        ? await db.prepare("INSERT OR IGNORE INTO daymark_notes (id, date_key, payload, version, deleted, updated_at) VALUES (?, ?, ?, 1, 0, ?)").bind(note.id, body.date, JSON.stringify(note), Date.now()).run()
        : await db.prepare("UPDATE daymark_notes SET date_key = ?, payload = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ? AND deleted = 0").bind(body.date, JSON.stringify(note), Date.now(), note.id, base).run();
      if (result.meta.changes === 1) return json({ version: base + 1 });
      return json({ error: "Conflict", row: publicRow(await currentRow(db, note.id)) }, 409);
    }
    if (body.kind === "delete") {
      if (!validId(body.id) || !Number.isSafeInteger(body.baseVersion) || (body.baseVersion as number) < 0) return json({ error: "Invalid delete" }, 400);
      const base = body.baseVersion as number;
      if (base === 0) {
        const existing = await currentRow(db, body.id as string);
        return existing ? json({ error: "Conflict", row: publicRow(existing) }, 409) : json({ version: 0 });
      }
      const result = await db.prepare("UPDATE daymark_notes SET payload = '{}', deleted = 1, version = version + 1, updated_at = ? WHERE id = ? AND version = ? AND deleted = 0").bind(Date.now(), body.id, base).run();
      if (result.meta.changes === 1) return json({ version: base + 1 });
      return json({ error: "Conflict", row: publicRow(await currentRow(db, body.id as string)) }, 409);
    }
    return json({ error: "Unknown operation" }, 400);
  } catch (error) { console.error("Daymark shared write failed", error); return json({ error: "Shared storage unavailable" }, 503); }
}
