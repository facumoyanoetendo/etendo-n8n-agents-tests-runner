import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const agent = await prisma.agent.findUnique({
    where: { id },
    include: {
      _count: { select: { testCases: true, testSuites: true, testRuns: true } },
    },
  });
  if (!agent) return NextResponse.json({ error: "Agente no encontrado." }, { status: 404 });
  return NextResponse.json(agent);
}

export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const agent = await prisma.agent.update({ where: { id }, data: body });
    return NextResponse.json(agent);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Record to update not found")) {
      return NextResponse.json({ error: "Agente no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    await prisma.agent.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Record to delete does not exist")) {
      return NextResponse.json({ error: "Agente no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
