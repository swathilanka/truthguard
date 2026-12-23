import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  role: text('role').default('researcher').notNull(),
  preferredLanguage: text('preferred_language').default('en').notNull(),
  retentionDays: integer('retention_days').default(90).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const verifications = pgTable('verifications', {
  id: serial('id').primaryKey(),
  verificationCode: text('verification_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  inputType: text('input_type').notNull(), // text | url | image | video | audio | telugu
  submittedContent: text('submitted_content').notNull(),
  submittedUrl: text('submitted_url'),
  mediaFileName: text('media_file_name'),
  mediaMimeType: text('media_mime_type'),
  transcript: text('transcript'),
  detectedLanguage: text('detected_language').default('English').notNull(),
  explanationLanguage: text('explanation_language').default('en').notNull(),
  overallVerdict: text('overall_verdict').notNull(), // VERIFIED_TRUE | FALSE | MISLEADING | UNVERIFIED
  evidenceStrength: text('evidence_strength').notNull(), // STRONG | MODERATE | LIMITED | INSUFFICIENT
  verdictSummary: text('verdict_summary').notNull(),
  whatConfirmed: jsonb('what_confirmed').$type<string[]>().default([]).notNull(),
  whatDisputed: jsonb('what_disputed').$type<string[]>().default([]).notNull(),
  whatUnknown: jsonb('what_unknown').$type<string[]>().default([]).notNull(),
  verdictRationale: text('verdict_rationale').default('').notNull(),
  additionalEvidenceNeeded: jsonb('additional_evidence_needed').$type<string[]>().default([]).notNull(),
  humanReviewFlag: boolean('human_review_flag').default(false).notNull(),
  humanReviewReason: text('human_review_reason'),
  isOpinionOrSatire: boolean('is_opinion_or_satire').default(false).notNull(),
  pipelineNotes: jsonb('pipeline_notes').$type<string[]>().default([]).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const claims = pgTable('claims', {
  id: serial('id').primaryKey(),
  verificationId: integer('verification_id')
    .references(() => verifications.id, { onDelete: 'cascade' })
    .notNull(),
  claimText: text('claim_text').notNull(),
  statementType: text('statement_type').default('FACTUAL').notNull(), // FACTUAL | OPINION | PREDICTION | RHETORICAL
  verdict: text('verdict').notNull(), // VERIFIED_TRUE | FALSE | MISLEADING | UNVERIFIED
  explanation: text('explanation').notNull(),
  supportingEvidence: jsonb('supporting_evidence').$type<string[]>().default([]).notNull(),
  contradictingEvidence: jsonb('contradicting_evidence').$type<string[]>().default([]).notNull(),
  namedEntities: jsonb('named_entities')
    .$type<{
      people: string[];
      organizations: string[];
      locations: string[];
      dates: string[];
      numbers: string[];
      events: string[];
    }>()
    .default({
      people: [],
      organizations: [],
      locations: [],
      dates: [],
      numbers: [],
      events: [],
    })
    .notNull(),
  sourceReliabilitySummary: text('source_reliability_summary').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const evidenceSources = pgTable('evidence_sources', {
  id: serial('id').primaryKey(),
  verificationId: integer('verification_id')
    .references(() => verifications.id, { onDelete: 'cascade' })
    .notNull(),
  sourceName: text('source_name').notNull(),
  headline: text('headline').notNull(),
  publicationDate: text('publication_date'),
  url: text('url').notNull(),
  domain: text('domain').default('').notNull(),
  sourceType: text('source_type').default('CREDIBLE_NEWS').notNull(), // OFFICIAL_GOVERNMENT | FACT_CHECKER | CREDIBLE_NEWS | INSTITUTIONAL_RECORD | RESEARCH_PUBLICATION | OTHER
  evidenceSummary: text('evidence_summary').default('').notNull(),
  relationship: text('relationship').default('RELATED_TO').notNull(), // SUPPORTS | CONTRADICTS | QUOTES | DERIVES_FROM | RELATED_TO
  isPrimarySource: boolean('is_primary_source').default(true).notNull(),
  derivedFromSourceName: text('derived_from_source_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const newsDnaEntries = pgTable('news_dna_entries', {
  id: serial('id').primaryKey(),
  verificationId: integer('verification_id').references(() => verifications.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  claimQuery: text('claim_query').notNull(),
  versionOrder: integer('version_order').default(1).notNull(),
  versionLabel: text('version_label').notNull(),
  headline: text('headline').notNull(),
  sourceName: text('source_name').notNull(),
  sourceUrl: text('source_url'),
  publicationDate: text('publication_date'),
  changeType: text('change_type').default('ORIGINAL').notNull(), // ORIGINAL | IMPORTANT_CHANGE | CONTEXTUAL_DIFFERENCE | CONTRADICTION | CLARIFICATION
  changedNumbers: jsonb('changed_numbers').$type<string[]>().default([]).notNull(),
  changedLocations: jsonb('changed_locations').$type<string[]>().default([]).notNull(),
  changedNames: jsonb('changed_names').$type<string[]>().default([]).notNull(),
  changedContext: text('changed_context').default('').notNull(),
  summary: text('summary').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  verifications: many(verifications),
  newsDnaEntries: many(newsDnaEntries),
}));

export const verificationsRelations = relations(verifications, ({ one, many }) => ({
  user: one(users, {
    fields: [verifications.userId],
    references: [users.id],
  }),
  claims: many(claims),
  evidenceSources: many(evidenceSources),
  newsDnaEntries: many(newsDnaEntries),
}));

export const claimsRelations = relations(claims, ({ one }) => ({
  verification: one(verifications, {
    fields: [claims.verificationId],
    references: [verifications.id],
  }),
}));

export const evidenceSourcesRelations = relations(evidenceSources, ({ one }) => ({
  verification: one(verifications, {
    fields: [evidenceSources.verificationId],
    references: [verifications.id],
  }),
}));

export const newsDnaEntriesRelations = relations(newsDnaEntries, ({ one }) => ({
  verification: one(verifications, {
    fields: [newsDnaEntries.verificationId],
    references: [verifications.id],
  }),
  user: one(users, {
    fields: [newsDnaEntries.userId],
    references: [users.id],
  }),
}));
