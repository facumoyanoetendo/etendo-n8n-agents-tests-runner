import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type N8nCaseResult = {
  name?: string;
  passed?: boolean;
  cleanOutput?: string;
  rawOutput?: string;
  escalated?: boolean;
  deterministicPassed?: boolean;
  deterministicHardFailures?: string[];
  deterministicWarnings?: string[];
  deterministicChecks?: { name: string; passed: boolean; severity: string; reason?: string }[];
  llmEvaluation?: { passed?: boolean; score?: number; reason?: string; checks?: unknown[] };
  failures?: string[];
  warnings?: string[];
  context?: string;
  [key: string]: unknown;
};

export async function POST(request: Request) {
  let body: {
    runId?: string;
    results?: N8nCaseResult[];
    reportHtmlFull?: string;
    [key: string]: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { runId, results = [], reportHtmlFull } = body;

  if (!runId) {
    return NextResponse.json({ error: "runId es obligatorio." }, { status: 400 });
  }

  const run = await prisma.testRun.findUnique({
    where: { id: runId },
    select: { id: true, agentId: true, summary: true },
  });

  if (!run) {
    return NextResponse.json({ error: "Run no encontrado." }, { status: 404 });
  }

  const runLabel = (run.summary as Record<string, unknown>)?.runLabel as string || "";

  // Get test cases for this agent to match results by slug
  const testCases = await prisma.testCase.findMany({
    where: { agentId: run.agentId },
    select: { id: true, slug: true },
  });

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const matchedCase = testCases.find((tc) => tc.slug === r.name) || testCases[i];
    if (!matchedCase) continue;

    await prisma.testResult.create({
      data: {
        testRunId: runId,
        testCaseId: matchedCase.id,
        passed: r.passed ?? false,
        score: r.llmEvaluation?.score ?? null,
        inputSent: { context: r.context, name: r.name } as object,
        agentOutput: { raw: r.rawOutput, clean: r.cleanOutput, escalated: r.escalated } as object,
        checks: {
          deterministic: {
            passed: r.deterministicPassed,
            hardFailures: r.deterministicHardFailures,
            warnings: r.deterministicWarnings,
            checks: r.deterministicChecks,
          },
          llm: r.llmEvaluation,
          failures: r.failures,
        } as object,
        warnings: (r.warnings ?? []) as object,
        artifacts: {} as object,
      },
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  await prisma.testRun.update({
    where: { id: runId },
    data: {
      status: "completed",
      finishedAt: new Date(),
      summary: {
        runLabel,
        total: results.length,
        passed: passedCount,
        failed: failedCount,
        reportHtmlFull: reportHtmlFull || null,
      } as object,
    },
  });

  return NextResponse.json({ ok: true });
}
