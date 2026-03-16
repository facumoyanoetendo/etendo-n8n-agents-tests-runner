import { NextResponse } from "next/server";

const DEFAULT_N8N_TEST_URL = "http://localhost:5678/webhook-test/jira-agent-test-runner";

export async function POST(request: Request) {
  const webhookUrl = process.env.N8N_JIRA_TEST_RUNNER_URL || DEFAULT_N8N_TEST_URL;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "El body del request no es un JSON válido." }, { status: 400 });
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const rawBody = await response.text();
    let data: unknown = rawBody;

    try {
      data = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      data = rawBody;
    }

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "n8n devolvió un error al ejecutar el workflow de test.",
          status: response.status,
          details: data,
          webhookUrl,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      webhookUrl,
      data,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "No se pudo contactar al webhook de n8n.",
        details: error instanceof Error ? error.message : "Unknown error",
        webhookUrl,
      },
      { status: 502 },
    );
  }
}
