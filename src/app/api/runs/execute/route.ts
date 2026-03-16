import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DEFAULT_WEBHOOK_URL = "http://localhost:5678/webhook/jira-agent-test-runner";

type TestCaseRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  inputPayload: unknown;
  evaluationChecks: unknown;
};

export async function POST(request: Request) {
  let body: { agentId?: string; suiteId?: string; testCaseIds?: string[]; runLabel?: string; mode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { agentId, suiteId, testCaseIds, runLabel, mode = "real" } = body;

  if (!agentId) {
    return NextResponse.json({ error: "agentId es obligatorio." }, { status: 400 });
  }

  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent) {
    return NextResponse.json({ error: "Agente no encontrado." }, { status: 404 });
  }

  // Get test cases: from suite or by IDs
  let testCases: TestCaseRow[];
  if (suiteId) {
    const suiteCases = await prisma.testSuiteCase.findMany({
      where: { suiteId },
      orderBy: { order: "asc" },
      include: { testCase: true },
    });
    testCases = suiteCases.map((sc) => sc.testCase);
  } else if (testCaseIds?.length) {
    testCases = await prisma.testCase.findMany({
      where: { id: { in: testCaseIds }, agentId },
    });
  } else {
    return NextResponse.json({ error: "Debe indicar suiteId o testCaseIds." }, { status: 400 });
  }

  if (!testCases.length) {
    return NextResponse.json({ error: "No se encontraron casos para ejecutar." }, { status: 400 });
  }

  // Create the run immediately
  const run = await prisma.testRun.create({
    data: {
      agentId,
      suiteId: suiteId || null,
      mode: mode === "mock" ? "mock" : "real",
      status: "running",
      startedAt: new Date(),
      summary: { runLabel: runLabel || "" },
    },
  });

  // Build n8n payload
  const n8nCases = testCases.map((tc) => {
    const input = (tc.inputPayload ?? {}) as Record<string, unknown>;
    const evalChecks = (tc.evaluationChecks ?? {}) as Record<string, unknown>;
    return {
      name: tc.slug,
      description: tc.description || tc.name,
      context: input.context || "",
      issueKey: input.issueKey || "",
      issueId: input.issueId || "",
      summary: input.summary || "",
      latestCustomerMessage: input.latestCustomerMessage || "",
      expectedLanguage: evalChecks.expectedLanguage || input.expectedLanguage || "",
      expectedEscalation: evalChecks.expectedEscalation ?? null,
      expectedContainsAll: evalChecks.expectedContainsAll ?? [],
      expectedContainsAny: evalChecks.expectedContainsAny ?? [],
      expectedNotContains: evalChecks.expectedNotContains ?? [],
      expectedMaxLength: evalChecks.expectedMaxLength ?? null,
      evaluationChecks: evalChecks.checks ?? [],
      runLabel: runLabel || "",
    };
  });

  const webhookUrl = agent.webhookUrl || process.env.N8N_JIRA_TEST_RUNNER_URL || DEFAULT_WEBHOOK_URL;
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const callbackUrl = `${appUrl}/api/runs/callback`;

  // Fire and forget — n8n calls callbackUrl when the workflow finishes
  fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cases: n8nCases, runLabel, runId: run.id, callbackUrl }),
    cache: "no-store",
  }).catch(async (err) => {
    // Only fires if n8n is unreachable (connection refused, DNS failure, etc.)
    const message = err instanceof Error ? err.message : "Error al contactar n8n";
    await prisma.testRun.update({
      where: { id: run.id },
      data: {
        status: "failed",
        finishedAt: new Date(),
        summary: { runLabel: runLabel || "", error: message } as object,
      },
    });
  });

  return NextResponse.json({ id: run.id, status: "running" });
}
