import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects";

export const projectMessageRoleEnum = pgEnum("project_message_role", [
  "user",
  "assistant",
  "system",
]);

export const projectMessages = pgTable(
  "project_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    role: projectMessageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    qnaPayload: jsonb("qna_payload").$type<unknown>(),
    modelUsed: text("model_used"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("project_messages_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
);
