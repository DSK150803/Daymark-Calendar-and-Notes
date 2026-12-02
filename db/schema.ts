import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const daymarkNotes = sqliteTable("daymark_notes", {
  id: text("id").primaryKey(),
  dateKey: text("date_key").notNull(),
  payload: text("payload").notNull(),
  version: integer("version").notNull().default(1),
  deleted: integer("deleted", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updated_at").notNull(),
});
