import type { Context, Config } from "@netlify/functions";
import { DROP_DATE_ISO, DROP_DATE_MS } from "./_shared/config.mjs";
import { getStudent } from "./_shared/students.mjs";

// Cheap check the client calls right after login/signup (and on every return visit) to
// decide which of three states to render, without pulling the full lesson payload.
export default async (req: Request, context: Context) => {
  const email = context.clientContext?.user?.email;
  if (!email) {
    return new Response(JSON.stringify({ error: "Not logged in." }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const student = await getStudent(email);
  if (!student) {
    return new Response(JSON.stringify({ status: "no_purchase", email }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  const open = Date.now() >= DROP_DATE_MS;
  return new Response(
    JSON.stringify({
      status: open ? "open" : "waiting",
      email,
      dropDate: DROP_DATE_ISO,
      progress: student.progress || {},
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
};

export const config: Config = {
  path: "/api/my-status",
};
