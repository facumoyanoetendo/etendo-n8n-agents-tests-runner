import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const agents = await prisma.agent.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { testCases: true, testSuites: true, testRuns: true } },
    },
  });
  return NextResponse.json(agents);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { name, slug, description, n8nWorkflowId, webhookUrl, inputAdapter, inputSchema, supportsMockMode } = body as {
    name?: string;
    slug?: string;
    description?: string;
    n8nWorkflowId?: string;
    webhookUrl?: string;
    inputAdapter?: string;
    inputSchema?: unknown;
    supportsMockMode?: boolean;
  };

  if (!name || !slug) {
    return NextResponse.json({ error: "name y slug son obligatorios." }, { status: 400 });
  }

  try {
    const agent = await prisma.agent.create({
      data: { name, slug, description, n8nWorkflowId, webhookUrl, inputAdapter, inputSchema: inputSchema ?? undefined, supportsMockMode },
    });
    return NextResponse.json(agent, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: `Ya existe un agente con slug "${slug}".` }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
