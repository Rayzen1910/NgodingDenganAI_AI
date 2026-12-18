import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./user";

export const projectStageEnum = pgEnum("project_stage", [
  "clarify",
  "prd",
  "tasks",
  "ready",
]);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    rawIdea: text("raw_idea").notNull(),
    techStack: jsonb("tech_stack").$type<string[]>().default([]).notNull(),
    stage: projectStageEnum("stage").default("clarify").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("projects_user_updated_idx").on(
      table.userId,
      table.updatedAt.desc(),
    ),
  ],
);
