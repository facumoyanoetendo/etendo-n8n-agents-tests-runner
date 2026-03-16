import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const agentId = searchParams.get("agentId");

  const where: Record<string, unknown> = {};
  if (agentId) where.agentId = agentId;

  const suites = await prisma.testSuite.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      agent: { select: { id: true, name: true, slug: true } },
      _count: { select: { suiteCases: true, testRuns: true } },
    },
  });
  return NextResponse.json(suites);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { agentId, name, slug, description } = body as {
    agentId?: string;
    name?: string;
    slug?: string;
    description?: string;
  };

  if (!agentId || !name || !slug) {
    return NextResponse.json({ error: "agentId, name y slug son obligatorios." }, { status: 400 });
  }

  try {
    const suite = await prisma.testSuite.create({
      data: { agentId, name, slug, description },
    });
    return NextResponse.json(suite, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: `Ya existe una suite con slug "${slug}" para este agente.` }, { status: 409 });
    }
    if (message.includes("Foreign key constraint")) {
      return NextResponse.json({ error: "El agentId no existe." }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
