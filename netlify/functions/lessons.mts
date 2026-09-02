import type { Context, Config } from "@netlify/functions";
import lessons from "./_shared/lessons-data.mjs";
import { DROP_DATE_ISO, DROP_DATE_MS } from "./_shared/config.mjs";
import { getStudent } from "./_shared/students.mjs";

export default async (req: Request, context: Context) => {
  const identityUser = context.clientContext?.user;
  const email = identityUser?.email;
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

  // This is the real gate — an account can exist and even have a purchase on file,
  // but content doesn't actually serve until the drop date, no matter what the UI shows.
  if (Date.now() < DROP_DATE_MS) {
    return new Response(JSON.stringify({ error: "not_open_yet", dropDate: DROP_DATE_ISO }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ lessons, progress: student.progress || {} }), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  });
};

export const config: Config = {
  path: "/api/lessons",
};
