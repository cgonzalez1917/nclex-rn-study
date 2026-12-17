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

function insertedRowId(result) {
  if (!result || !result.meta || result.meta.last_row_id == null) return null;
  const id = result.meta.last_row_id;
  if (typeof id === "number" && Number.isFinite(id)) return id;
  if (typeof id === "string" && id.trim()) return id.trim();
  return null;
}

function bytesToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

async function signSuggestionBody(secret, timestamp, body) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + body));
  return bytesToHex(mac);
}

async function postSuggestionNotice(url, secret, payload) {
  try {
    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await signSuggestionBody(secret, timestamp, body);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Nclex-Signature": "t=" + timestamp + ",v1=" + signature
      },
      body: body
    });
    if (!response.ok) console.error("Suggestion notification failed", response.status);
  } catch (err) {
    console.error("Suggestion notification failed");
  }
}

function notifySavedSuggestion(context, env, payload) {
  const url = env.ROUTINE_WEBHOOK_URL;
  const secret = env.ROUTINE_WEBHOOK_SIGNING_SECRET;
  if (!url || !secret || !context || typeof context.waitUntil !== "function") return;
  try {
    context.waitUntil(postSuggestionNotice(url, secret, payload));
  } catch (err) {
    console.error("Suggestion notification failed");
  }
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

  let inserted;
  try {
    inserted = await env.DB.prepare(
      "INSERT INTO suggestions (name, page, question_id, message, user_agent) VALUES (?, ?, ?, ?, ?)"
    ).bind(name || null, page || null, questionId || null, message, userAgent || null).run();
  } catch (err) {
    return json({ error: "Could not save the suggestion." }, 500);
  }

  notifySavedSuggestion(context, env, {
    source: "nclex-rn-study suggestions",
    id: insertedRowId(inserted),
    created_at: new Date().toISOString(),
    name: name,
    page: page,
    question_id: questionId,
    message: message
  });

  return json({ ok: true }, 200);
}
