import type { Context, Config } from "@netlify/functions";
import { getStudent, setProgress } from "./_shared/students.mjs";

const VALID_LESSON = /^lesson-(?:[1-9]|1[0-2])$/; // lesson-1 .. lesson-12

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }

  const email = context.clientContext?.user?.email;
  if (!email) {
    return new Response(JSON.stringify({ error: "Not logged in." }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const student = await getStudent(email);
  if (!student) {
    return new Response(JSON.stringify({ error: "No purchase found for this account." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }

  let body: { lessonId?: string; done?: boolean };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  if (!body.lessonId || !VALID_LESSON.test(body.lessonId)) {
    return new Response(JSON.stringify({ error: "Invalid lessonId." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const updated = await setProgress(email, body.lessonId, !!body.done);
  return new Response(JSON.stringify({ progress: updated?.progress || {} }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

export const config: Config = {
  path: "/api/progress",
};
