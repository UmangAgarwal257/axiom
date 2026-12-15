import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  vector,
} from "drizzle-orm/pg-core";

// --- Better Auth core tables ---

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { mode: "date" }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { mode: "date" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
  },
  (t) => [index("account_user_idx").on(t.userId)]
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }),
  updatedAt: timestamp("updated_at", { mode: "date" }),
});

// --- Axiom Study Studio tables ---

export const documents = pgTable(
  "documents",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    totalPages: integer("total_pages").notNull().default(1),
    filePath: text("file_path").notNull(),
    summary: text("summary"),
    /** SHA-256 of the PDF bytes, used to spot re-uploads of a file the user already has. */
    contentHash: text("content_hash"),
    /** When an embedding backfill last claimed this document; prevents concurrent duplicate runs. */
    embeddingClaimedAt: timestamp("embedding_claimed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  },
  (t) => [
    index("documents_user_created_idx").on(t.userId, t.createdAt),
    index("documents_user_hash_idx").on(t.userId, t.contentHash),
  ]
);

export const documentChunks = pgTable(
  "document_chunks",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    keywords: text("keywords").notNull().default(""),
    /** Qwen3 passage embedding (EMBEDDING_DIMENSIONS in lib/embeddings); null until embedded. */
    embedding: vector("embedding", { dimensions: 1024 }),
  },
  (t) => [index("document_chunks_doc_idx").on(t.documentId, t.userId, t.chunkIndex)]
);

export const pdfMessages = pgTable(
  "pdf_messages",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    citationsJson: text("citations_json").notNull().default("[]"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  },
  (t) => [index("pdf_messages_doc_idx").on(t.documentId, t.userId, t.createdAt)]
);

export const chatThreads = pgTable(
  "chat_threads",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    topic: text("topic"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
  },
  (t) => [index("chat_threads_user_updated_idx").on(t.userId, t.updatedAt)]
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    metadataJson: text("metadata_json").notNull().default("{}"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  },
  (t) => [index("chat_messages_thread_created_idx").on(t.threadId, t.createdAt)]
);

export const userMemories = pgTable(
  "user_memories",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    category: text("category").notNull().default("concept"),
    topic: text("topic"),
    importance: integer("importance").notNull().default(3),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  },
  (t) => [index("user_memories_user_created_idx").on(t.userId, t.createdAt)]
);

export const topicMastery = pgTable(
  "topic_mastery",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
    category: text("category").notNull().default("Core"),
    masteryScore: integer("mastery_score").notNull().default(50),
    easinessFactor: doublePrecision("easiness_factor").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(1),
    repetitions: integer("repetitions").notNull().default(0),
    nextReviewAt: timestamp("next_review_at", { mode: "date" }).notNull(),
    lastReviewedAt: timestamp("last_reviewed_at", { mode: "date" }),
    prerequisitesJson: text("prerequisites_json").notNull().default("[]"),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
  },
  (t) => [index("topic_mastery_user_score_idx").on(t.userId, t.masteryScore)]
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
    documentId: text("document_id"),
    score: integer("score").notNull(),
    totalQuestions: integer("total_questions").notNull(),
    questionsJson: text("questions_json").notNull(),
    answersJson: text("answers_json").notNull().default("[]"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  },
  (t) => [index("quiz_attempts_user_created_idx").on(t.userId, t.createdAt)]
);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    topic: text("topic").notNull().default("Focused Study"),
    durationMinutes: integer("duration_minutes").notNull(),
    mode: text("mode").notNull().default("pomodoro"),
    completedAt: timestamp("completed_at", { mode: "date" }).notNull(),
  },
  (t) => [index("study_sessions_user_completed_idx").on(t.userId, t.completedAt)]
);

export const notes = pgTable(
  "notes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: text("content").notNull(),
    topic: text("topic").notNull().default("General"),
    tagsJson: text("tags_json").notNull().default("[]"),
    pinned: boolean("pinned").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
  },
  (t) => [index("notes_user_updated_idx").on(t.userId, t.updatedAt)]
);

export const studyPlans = pgTable(
  "study_plans",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    examName: text("exam_name").notNull(),
    targetDate: text("target_date").notNull(),
    hoursPerDay: integer("hours_per_day").notNull().default(2),
    level: text("level").notNull().default("intermediate"),
    weeksJson: text("weeks_json").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
  },
  (t) => [index("study_plans_user_updated_idx").on(t.userId, t.updatedAt)]
);

export const curatedResources = pgTable(
  "curated_resources",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    summary: text("summary").notNull(),
    resourceType: text("resource_type").notNull().default("article"),
    difficulty: text("difficulty").notNull().default("intermediate"),
    sourceDomain: text("source_domain").notNull().default(""),
    saved: boolean("saved").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  },
  (t) => [index("curated_resources_user_created_idx").on(t.userId, t.createdAt)]
);

export const reminderPreferences = pgTable("reminder_preferences", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  dailyEnabled: boolean("daily_enabled").notNull().default(true),
  dailyHour: integer("daily_hour").notNull().default(19),
  streakWarningEnabled: boolean("streak_warning_enabled").notNull().default(true),
  spacedRepetitionEnabled: boolean("spaced_repetition_enabled").notNull().default(true),
  weeklyDigestEnabled: boolean("weekly_digest_enabled").notNull().default(true),
  timezone: text("timezone").notNull().default("UTC"),
  lastSentAt: timestamp("last_sent_at", { mode: "date" }),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
});
