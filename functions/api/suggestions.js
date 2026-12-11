function json(body, status, extraHeaders) {
  const headers = { "content-type": "application/json; charset=utf-8" };
  if (extraHeaders) {
    Object.keys(extraHeaders).forEach(function (key) {
      headers[key] = extraHeaders[key];
    });
  }
  return new Response(JSON.stringify(body), { status: status, headers: headers });
}

function textValue(value) {
  return typeof value === "string" ? value.trim() : "";
}

function honeypotFilled(value) {
  if (typeof value === "string") return value.trim().length > 0;
  return value != null && value !== false;
}

export async function onRequest(context) {
  const request = context.request;
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405, { allow: "POST" });
  }

  let body;
  try {
    body = await request.json();
  } catch (err) {
    return json({ error: "Send a JSON body." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Send a JSON body." }, 400);
  }

  if (honeypotFilled(body.website)) {
    return json({ ok: true }, 200);
  }

  const message = textValue(body.message);
  const name = textValue(body.name);
  const page = textValue(body.page);
  const questionId = textValue(body.question_id);

  if (message.length < 3 || message.length > 2000) {
    return json({ error: "The message must be 3 to 2000 characters." }, 400);
  }
  if (name.length > 80) {
    return json({ error: "The name must be 80 characters or fewer." }, 400);
  }
  if (page.length > 200) {
    return json({ error: "The page must be 200 characters or fewer." }, 400);
  }
  if (questionId.length > 80) {
    return json({ error: "The question id must be 80 characters or fewer." }, 400);
  }

  const env = context.env || {};
  if (!env.DB) {
    return json({ error: "DB not bound" }, 503);
  }

  const userAgent = textValue(request.headers.get("user-agent")).slice(0, 300);

  try {
    await env.DB.prepare(
      "INSERT INTO suggestions (name, page, question_id, message, user_agent) VALUES (?, ?, ?, ?, ?)"
    ).bind(name || null, page || null, questionId || null, message, userAgent || null).run();
  } catch (err) {
    return json({ error: "Could not save the suggestion." }, 500);
  }

  return json({ ok: true }, 200);
}
