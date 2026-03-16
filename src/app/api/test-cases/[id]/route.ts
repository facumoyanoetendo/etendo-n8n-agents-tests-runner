import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const testCase = await prisma.testCase.findUnique({
    where: { id },
    include: { agent: { select: { id: true, name: true, slug: true } } },
  });
  if (!testCase) return NextResponse.json({ error: "Caso no encontrado." }, { status: 404 });
  return NextResponse.json(testCase);
}

export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  // Don't allow changing agentId
  delete body.id;
  delete body.createdAt;
  delete body.updatedAt;

  try {
    const testCase = await prisma.testCase.update({ where: { id }, data: body });
    return NextResponse.json(testCase);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Record to update not found")) {
      return NextResponse.json({ error: "Caso no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    await prisma.testCase.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Record to delete does not exist")) {
      return NextResponse.json({ error: "Caso no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
