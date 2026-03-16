import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const agentId = searchParams.get("agentId");
  const tag = searchParams.get("tag");

  const where: Record<string, unknown> = {};
  if (agentId) where.agentId = agentId;
  if (tag) where.tags = { has: tag };

  const cases = await prisma.testCase.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { agent: { select: { id: true, name: true, slug: true } } },
  });
  return NextResponse.json(cases);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { agentId, name, slug, description, inputPayload, evaluationChecks, tags } = body as {
    agentId?: string;
    name?: string;
    slug?: string;
    description?: string;
    inputPayload?: unknown;
    evaluationChecks?: unknown;
    tags?: string[];
  };

  if (!agentId || !name || !slug) {
    return NextResponse.json({ error: "agentId, name y slug son obligatorios." }, { status: 400 });
  }
  if (!inputPayload || typeof inputPayload !== "object") {
    return NextResponse.json({ error: "inputPayload debe ser un objeto JSON." }, { status: 400 });
  }

  try {
    const testCase = await prisma.testCase.create({
      data: {
        agentId,
        name,
        slug,
        description,
        inputPayload: inputPayload as object,
        evaluationChecks: (evaluationChecks ?? []) as object,
        tags: tags ?? [],
      },
    });
    return NextResponse.json(testCase, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: `Ya existe un caso con slug "${slug}" para este agente.` }, { status: 409 });
    }
    if (message.includes("Foreign key constraint")) {
      return NextResponse.json({ error: "El agentId no existe." }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
