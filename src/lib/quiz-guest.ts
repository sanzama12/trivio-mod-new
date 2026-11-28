import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { signToken, verifyToken } from "@/services/session.service";

const COOKIE = "trovio_quiz_guest";
const MAX_AGE = 365 * 24 * 60 * 60;
const secure = process.env.NODE_ENV === "production";

export async function readQuizGuestSubject(): Promise<string | null> {
  const store = await cookies();
  const existing = verifyToken<{ id: string; typ: string }>(store.get(COOKIE)?.value);
  if (existing?.typ === "quiz-guest" && /^[a-f0-9-]{36}$/i.test(existing.id)) {
    return `guest:${existing.id}`;
  }
  return null;
}

export async function quizDraftIdentity(
  userId?: string | null,
): Promise<{ subject: string; guestSubject: string | null; guestToken?: string }> {
  const guestSubject = await readQuizGuestSubject();
  if (userId) {
    return { subject: `user:${userId}`, guestSubject };
  }
  if (guestSubject) {
    return { subject: guestSubject, guestSubject };
  }
  const id = randomUUID();
  return {
    subject: `guest:${id}`,
    guestSubject: `guest:${id}`,
    guestToken: signToken({ id, typ: "quiz-guest" }, MAX_AGE),
  };
}

export function attachQuizGuestCookie(response: Response, token?: string): Response {
  if (!token) return response;
  response.headers.append(
    "Set-Cookie",
    `${COOKIE}=${token}; Max-Age=${MAX_AGE}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
  );
  return response;
}
