import type { Context, Config } from "@netlify/functions";
import downloads from "./_shared/downloads-data.mjs";
import { DROP_DATE_ISO, DROP_DATE_MS } from "./_shared/config.mjs";
import { getStudent } from "./_shared/students.mjs";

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
    return new Response(JSON.stringify({ error: "No purchase found for this account." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }

  if (Date.now() < DROP_DATE_MS) {
    return new Response(JSON.stringify({ error: "not_open_yet", dropDate: DROP_DATE_ISO }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }

  const file = context.params.file;
  const entry = (downloads as Record<string, { name: string; mime: string; base64: string }>)[file];
  if (!entry) {
    return new Response(JSON.stringify({ error: "Unknown file." }), {
      status: 404,
      headers: { "content-type": "application/json" },
    });
  }

  const bytes = Buffer.from(entry.base64, "base64");
  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": entry.mime,
      "content-disposition": `attachment; filename="${entry.name}"`,
      "cache-control": "private, no-store",
    },
  });
};

export const config: Config = {
  path: "/api/download/:file",
};
