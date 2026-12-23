import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { claims, evidenceSources, newsDnaEntries, users, verifications } from './schema.ts';
import type {
  DashboardStats,
  LanguageCode,
  NewsDnaRecord,
  VerificationReport,
} from '../types/verification.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const cleanName = (displayName ?? '').trim();
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: cleanName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
          ...(cleanName ? { displayName: cleanName } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to access user profile right now.', { cause: error });
  }
}

export async function getUserProfileByUid(uid: string) {
  try {
    const [row] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Failed to read user profile:', error);
    throw new Error('Unable to load user profile.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    preferredLanguage?: LanguageCode;
    retentionDays?: number;
  },
) {
  try {
    const [row] = await db
      .update(users)
      .set({
        ...(updates.displayName !== undefined ? { displayName: updates.displayName } : {}),
        ...(updates.preferredLanguage !== undefined
          ? { preferredLanguage: updates.preferredLanguage }
          : {}),
        ...(updates.retentionDays !== undefined ? { retentionDays: updates.retentionDays } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return row ?? null;
  } catch (error) {
    console.error('Failed to update user profile:', error);
    throw new Error('Unable to update profile settings.', { cause: error });
  }
}

export async function saveVerificationReport(
  report: VerificationReport,
  userId: number | null,
): Promise<VerificationReport> {
  try {
    const [inserted] = await db
      .insert(verifications)
      .values({
        verificationCode: report.verificationCode,
        userId,
        inputType: report.inputType,
        submittedContent: report.submittedContent,
        submittedUrl: report.submittedUrl ?? null,
        mediaFileName: report.mediaFileName ?? null,
        mediaMimeType: report.mediaMimeType ?? null,
        transcript: report.transcript ?? null,
        detectedLanguage: report.detectedLanguage,
        explanationLanguage: report.explanationLanguage,
        overallVerdict: report.overallVerdict,
        evidenceStrength: report.evidenceStrength,
        verdictSummary: report.verdictSummary,
        whatConfirmed: report.whatConfirmed,
        whatDisputed: report.whatDisputed,
        whatUnknown: report.whatUnknown,
        verdictRationale: report.verdictRationale,
        additionalEvidenceNeeded: report.additionalEvidenceNeeded,
        humanReviewFlag: report.humanReviewFlag,
        humanReviewReason: report.humanReviewReason ?? null,
        isOpinionOrSatire: report.isOpinionOrSatire,
        pipelineNotes: report.pipelineNotes,
      })
      .returning();

    const verificationId = inserted.id;

    if (report.claims.length > 0) {
      await db.insert(claims).values(
        report.claims.map((c) => ({
          verificationId,
          claimText: c.claimText,
          statementType: c.statementType,
          verdict: c.verdict,
          explanation: c.explanation,
          supportingEvidence: c.supportingEvidence,
          contradictingEvidence: c.contradictingEvidence,
          namedEntities: c.namedEntities,
          sourceReliabilitySummary: c.sourceReliabilitySummary,
        })),
      );
    }

    if (report.sources.length > 0) {
      await db.insert(evidenceSources).values(
        report.sources.map((s) => ({
          verificationId,
          sourceName: s.sourceName,
          headline: s.headline,
          publicationDate: s.publicationDate ?? null,
          url: s.url,
          domain: s.domain,
          sourceType: s.sourceType,
          evidenceSummary: s.evidenceSummary,
          relationship: s.relationship,
          isPrimarySource: s.isPrimarySource,
          derivedFromSourceName: s.derivedFromSourceName ?? null,
        })),
      );
    }

    return {
      ...report,
      id: verificationId,
      savedToAccount: Boolean(userId),
      createdAt: inserted.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to persist verification report:', error);
    throw new Error('Unable to save verification report to the database.', { cause: error });
  }
}

export async function listVerificationsForUid(
  uid: string,
  search?: string,
  verdictFilter?: string,
) {
  try {
    const userRow = await getUserProfileByUid(uid);
    if (!userRow) return [];

    const rows = await db
      .select()
      .from(verifications)
      .where(eq(verifications.userId, userRow.id))
      .orderBy(desc(verifications.createdAt))
      .limit(200);

    const q = (search ?? '').trim().toLowerCase();
    const vf = (verdictFilter ?? '').trim().toUpperCase();

    return rows
      .filter((r) => {
        if (vf && vf !== 'ALL' && r.overallVerdict !== vf) return false;
        if (!q) return true;
        return (
          r.verificationCode.toLowerCase().includes(q) ||
          r.submittedContent.toLowerCase().includes(q) ||
          r.verdictSummary.toLowerCase().includes(q)
        );
      })
      .map((r) => ({
        id: r.id,
        verificationCode: r.verificationCode,
        inputType: r.inputType,
        submittedContent: r.submittedContent,
        detectedLanguage: r.detectedLanguage,
        explanationLanguage: r.explanationLanguage,
        overallVerdict: r.overallVerdict,
        evidenceStrength: r.evidenceStrength,
        verdictSummary: r.verdictSummary,
        humanReviewFlag: r.humanReviewFlag,
        createdAt: r.createdAt.toISOString(),
      }));
  } catch (error) {
    console.error('Failed to list verification history:', error);
    throw new Error('Unable to retrieve verification history.', { cause: error });
  }
}

export async function getVerificationByCodeForUid(
  code: string,
  uid: string,
): Promise<VerificationReport | null> {
  try {
    const userRow = await getUserProfileByUid(uid);
    if (!userRow) return null;

    const [row] = await db
      .select()
      .from(verifications)
      .where(and(eq(verifications.verificationCode, code), eq(verifications.userId, userRow.id)))
      .limit(1);

    if (!row) return null;

    const [claimRows, sourceRows] = await Promise.all([
      db.select().from(claims).where(eq(claims.verificationId, row.id)),
      db.select().from(evidenceSources).where(eq(evidenceSources.verificationId, row.id)),
    ]);

    return {
      id: row.id,
      verificationCode: row.verificationCode,
      inputType: row.inputType as VerificationReport['inputType'],
      submittedContent: row.submittedContent,
      submittedUrl: row.submittedUrl,
      mediaFileName: row.mediaFileName,
      mediaMimeType: row.mediaMimeType,
      transcript: row.transcript,
      detectedLanguage: row.detectedLanguage,
      explanationLanguage: row.explanationLanguage as LanguageCode,
      overallVerdict: row.overallVerdict as VerificationReport['overallVerdict'],
      evidenceStrength: row.evidenceStrength as VerificationReport['evidenceStrength'],
      verdictSummary: row.verdictSummary,
      whatConfirmed: row.whatConfirmed,
      whatDisputed: row.whatDisputed,
      whatUnknown: row.whatUnknown,
      verdictRationale: row.verdictRationale,
      additionalEvidenceNeeded: row.additionalEvidenceNeeded,
      humanReviewFlag: row.humanReviewFlag,
      humanReviewReason: row.humanReviewReason,
      isOpinionOrSatire: row.isOpinionOrSatire,
      pipelineNotes: row.pipelineNotes,
      claims: claimRows.map((c) => ({
        id: c.id,
        claimText: c.claimText,
        statementType: c.statementType as VerificationReport['claims'][number]['statementType'],
        verdict: c.verdict as VerificationReport['overallVerdict'],
        explanation: c.explanation,
        supportingEvidence: c.supportingEvidence,
        contradictingEvidence: c.contradictingEvidence,
        namedEntities: c.namedEntities,
        sourceReliabilitySummary: c.sourceReliabilitySummary,
      })),
      sources: sourceRows.map((s) => ({
        id: s.id,
        sourceName: s.sourceName,
        headline: s.headline,
        publicationDate: s.publicationDate,
        url: s.url,
        domain: s.domain,
        sourceType: s.sourceType as VerificationReport['sources'][number]['sourceType'],
        evidenceSummary: s.evidenceSummary,
        relationship: s.relationship as VerificationReport['sources'][number]['relationship'],
        isPrimarySource: s.isPrimarySource,
        derivedFromSourceName: s.derivedFromSourceName,
      })),
      savedToAccount: true,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to fetch verification report:', error);
    throw new Error('Unable to load verification report.', { cause: error });
  }
}

export async function deleteVerificationByCodeForUid(code: string, uid: string): Promise<boolean> {
  try {
    const userRow = await getUserProfileByUid(uid);
    if (!userRow) return false;

    const deleted = await db
      .delete(verifications)
      .where(and(eq(verifications.verificationCode, code), eq(verifications.userId, userRow.id)))
      .returning({ id: verifications.id });

    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete verification:', error);
    throw new Error('Unable to delete verification record.', { cause: error });
  }
}

export async function deleteAllVerificationsForUid(uid: string): Promise<number> {
  try {
    const userRow = await getUserProfileByUid(uid);
    if (!userRow) return 0;
    const deleted = await db
      .delete(verifications)
      .where(eq(verifications.userId, userRow.id))
      .returning({ id: verifications.id });
    await db.delete(newsDnaEntries).where(eq(newsDnaEntries.userId, userRow.id));
    return deleted.length;
  } catch (error) {
    console.error('Failed to clear user verification data:', error);
    throw new Error('Unable to clear verification data.', { cause: error });
  }
}

export async function getDashboardStatsForUid(uid: string): Promise<DashboardStats> {
  try {
    const userRow = await getUserProfileByUid(uid);
    if (!userRow) {
      return {
        total: 0,
        verifiedTrue: 0,
        falseCount: 0,
        misleading: 0,
        unverified: 0,
        byInputType: [],
        recentActivity: [],
      };
    }

    const rows = await db
      .select({
        verdict: verifications.overallVerdict,
        inputType: verifications.inputType,
        createdAt: verifications.createdAt,
      })
      .from(verifications)
      .where(eq(verifications.userId, userRow.id))
      .orderBy(desc(verifications.createdAt));

    let verifiedTrue = 0;
    let falseCount = 0;
    let misleading = 0;
    let unverified = 0;
    const inputMap = new Map<string, number>();
    const dayMap = new Map<string, number>();

    for (const r of rows) {
      if (r.verdict === 'VERIFIED_TRUE') verifiedTrue++;
      else if (r.verdict === 'FALSE') falseCount++;
      else if (r.verdict === 'MISLEADING') misleading++;
      else unverified++;

      inputMap.set(r.inputType, (inputMap.get(r.inputType) ?? 0) + 1);
      const dayKey = r.createdAt.toISOString().slice(0, 10);
      dayMap.set(dayKey, (dayMap.get(dayKey) ?? 0) + 1);
    }

    const recentActivity = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({ date, count }));

    return {
      total: rows.length,
      verifiedTrue,
      falseCount,
      misleading,
      unverified,
      byInputType: Array.from(inputMap.entries()).map(([type, count]) => ({ type, count })),
      recentActivity,
    };
  } catch (error) {
    console.error('Failed to compute dashboard stats:', error);
    throw new Error('Unable to load dashboard analytics.', { cause: error });
  }
}

export async function saveNewsDnaEntries(
  claimQuery: string,
  versions: NewsDnaRecord[],
  userId: number | null,
) {
  if (!userId || versions.length === 0) return;
  try {
    await db.insert(newsDnaEntries).values(
      versions.map((v) => ({
        userId,
        claimQuery,
        versionOrder: v.versionOrder,
        versionLabel: v.versionLabel,
        headline: v.headline,
        sourceName: v.sourceName,
        sourceUrl: v.sourceUrl,
        publicationDate: v.publicationDate,
        changeType: v.changeType,
        changedNumbers: v.changedNumbers,
        changedLocations: v.changedLocations,
        changedNames: v.changedNames,
        changedContext: v.changedContext,
        summary: v.summary,
      })),
    );
  } catch (error) {
    console.error('Failed to save News DNA entries:', error);
  }
}

export async function getRecentDnaQueriesForUid(uid: string) {
  try {
    const userRow = await getUserProfileByUid(uid);
    if (!userRow) return [];
    const rows = await db
      .select({
        claimQuery: newsDnaEntries.claimQuery,
        latestAt: sql<string>`max(${newsDnaEntries.createdAt})`,
        count: sql<number>`count(*)::int`,
      })
      .from(newsDnaEntries)
      .where(eq(newsDnaEntries.userId, userRow.id))
      .groupBy(newsDnaEntries.claimQuery)
      .orderBy(desc(sql`max(${newsDnaEntries.createdAt})`))
      .limit(10);
    return rows;
  } catch (error) {
    console.error('Failed to fetch DNA queries:', error);
    return [];
  }
}
