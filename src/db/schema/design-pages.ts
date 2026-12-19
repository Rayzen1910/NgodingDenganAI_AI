import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects";

export const designViewportEnum = pgEnum("design_viewport", [
  "mobile",
  "desktop",
]);

export const designPages = pgTable(
  "design_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    viewport: designViewportEnum("viewport").notNull(),
    htmlCode: text("html_code").notNull(),
    version: integer("version").notNull(),
    changeSummary: text("change_summary"),
    isCurrent: boolean("is_current").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("design_pages_project_name_version_idx").on(
      table.projectId,
      table.name,
      table.version,
    ),
    index("design_pages_project_current_idx").on(
      table.projectId,
      table.isCurrent,
    ),
  ],
);
