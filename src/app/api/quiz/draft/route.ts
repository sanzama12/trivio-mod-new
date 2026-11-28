import { NextResponse } from "next/server";
import { repositories } from "@database/repositories";
import type { RiasecDraftDocument } from "@database/repositories/types";
import { RIASEC_ASSESSMENT_VERSION, RIASEC_QUESTIONS } from "@/domain/riasec-questions";
import { getCurrentUser } from "@/lib/auth";
import { BodyTooLargeError, readJson, tooLarge } from "@/lib/http";
import { attachQuizGuestCookie, quizDraftIdentity } from "@/lib/quiz-guest";
import { countCompletedAnswers, sanitizeDraftAnswers } from "@/services/riasec-draft";
import { scoreAnswers } from "@/services/riasec.service";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;
const PAGE_COUNT = RIASEC_QUESTIONS.length / PAGE_SIZE;

function sanitizeDraftNode(raw: unknown): RiasecDraftDocument["draft"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const answers = sanitizeDraftAnswers(record.answers);
  const completed = countCompletedAnswers(answers);
  const rawPage = record.page;
  const page = typeof rawPage === "number" && Number.isInteger(rawPage)
    ? Math.max(0, Math.min(PAGE_COUNT - 1, rawPage))
    : 0;
  if (completed === 0 && page <= 0) return null;
  const rawUpdatedAt = record.updatedAt;
  const updatedAt = typeof rawUpdatedAt === "number" && Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
    ? rawUpdatedAt
    : Date.now();
  return { answers, page, updatedAt };
}

function hasUsableDoc(doc: RiasecDraftDocument | null): doc is RiasecDraftDocument {
  if (!doc || doc.version !== RIASEC_ASSESSMENT_VERSION) return false;
  return Boolean(doc.draft || doc.submitted || doc.result);
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const identity = await quizDraftIdentity(user?.id);

    let doc = await repositories.riasecDrafts.get(identity.subject);
    let migratedFromGuest = false;

    if (user?.id && identity.guestSubject && !hasUsableDoc(doc)) {
      const guestDoc = await repositories.riasecDrafts.get(identity.guestSubject);
      if (hasUsableDoc(guestDoc)) {
        doc = await repositories.riasecDrafts.put(identity.subject, {
          ...guestDoc,
          updatedAt: new Date().toISOString(),
        });
        await repositories.riasecDrafts.delete(identity.guestSubject);
        migratedFromGuest = Boolean(guestDoc.draft && countCompletedAnswers(guestDoc.draft.answers) > 0);
      }
    }

    const validDoc = hasUsableDoc(doc) ? doc : null;
    return attachQuizGuestCookie(
      NextResponse.json(
        {
          ok: true,
          draft: validDoc?.draft ?? null,
          submittedAnswers: validDoc?.submitted?.answers ?? null,
          result: validDoc?.result ?? null,
          migratedFromGuest,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      ),
      identity.guestToken,
    );
  } catch (error) {
    console.error("[trovio:quiz-draft] GET failed:", error);
    return NextResponse.json({ ok: false, message: "Không tải được tiến độ trắc nghiệm từ cơ sở dữ liệu." }, { status: 500 });
  }
}

async function handleSave(req: Request) {
  let body: { draft?: unknown; submittedAnswers?: unknown } | null = null;
  try {
    body = await readJson<{ draft?: unknown; submittedAnswers?: unknown }>(req, 32 * 1024);
  } catch (error) {
    if (error instanceof BodyTooLargeError) return tooLarge();
    return NextResponse.json({ ok: false, message: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, message: "Thiếu dữ liệu cần lưu." }, { status: 400 });
  }

  try {
    const user = await getCurrentUser();
    const identity = await quizDraftIdentity(user?.id);
    const existing = await repositories.riasecDrafts.get(identity.subject);
    const base = hasUsableDoc(existing) ? existing : null;

    let nextDraft = base?.draft ?? null;
    if ("draft" in body) {
      nextDraft = body.draft === null ? null : sanitizeDraftNode(body.draft);
    }

    let nextSubmitted = base?.submitted ?? null;
    let nextResult = base?.result ?? null;
    if ("submittedAnswers" in body) {
      if (body.submittedAnswers === null) {
        nextSubmitted = null;
        nextResult = null;
      } else {
        const cleanSubmitted = sanitizeDraftAnswers(body.submittedAnswers);
        if (countCompletedAnswers(cleanSubmitted) === RIASEC_QUESTIONS.length) {
          nextSubmitted = { answers: cleanSubmitted, updatedAt: Date.now() };
          nextResult = scoreAnswers(cleanSubmitted) ?? nextResult;
        }
      }
    }

    if (!nextDraft && !nextSubmitted && !nextResult) {
      await repositories.riasecDrafts.delete(identity.subject);
    } else {
      await repositories.riasecDrafts.put(identity.subject, {
        version: RIASEC_ASSESSMENT_VERSION,
        draft: nextDraft,
        submitted: nextSubmitted,
        result: nextResult,
        updatedAt: new Date().toISOString(),
      });
    }

    return attachQuizGuestCookie(
      NextResponse.json(
        {
          ok: true,
          draft: nextDraft,
          submittedAnswers: nextSubmitted?.answers ?? null,
          result: nextResult,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      ),
      identity.guestToken,
    );
  } catch (error) {
    console.error("[trovio:quiz-draft] SAVE failed:", error);
    return NextResponse.json({ ok: false, message: "Chưa lưu được tiến độ trắc nghiệm lên cơ sở dữ liệu." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  return handleSave(req);
}

export async function POST(req: Request) {
  return handleSave(req);
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    const identity = await quizDraftIdentity(user?.id);
    const scope = new URL(req.url).searchParams.get("scope");

    if (scope === "all") {
      await repositories.riasecDrafts.delete(identity.subject);
    } else {
      const existing = await repositories.riasecDrafts.get(identity.subject);
      if (hasUsableDoc(existing)) {
        if (!existing.submitted && !existing.result) {
          await repositories.riasecDrafts.delete(identity.subject);
        } else {
          await repositories.riasecDrafts.put(identity.subject, {
            ...existing,
            draft: null,
            updatedAt: new Date().toISOString(),
          });
        }
      }
    }

    return attachQuizGuestCookie(
      NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } }),
      identity.guestToken,
    );
  } catch (error) {
    console.error("[trovio:quiz-draft] DELETE failed:", error);
    return NextResponse.json({ ok: false, message: "Chưa xóa được dữ liệu trắc nghiệm." }, { status: 500 });
  }
}
