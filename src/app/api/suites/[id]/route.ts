import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const suite = await prisma.testSuite.findUnique({
    where: { id },
    include: {
      agent: { select: { id: true, name: true, slug: true } },
      suiteCases: {
        orderBy: { order: "asc" },
        include: { testCase: true },
      },
    },
  });
  if (!suite) return NextResponse.json({ error: "Suite no encontrada." }, { status: 404 });
  return NextResponse.json(suite);
}

export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  delete body.id;
  delete body.createdAt;
  delete body.updatedAt;
  delete body.suiteCases;

  try {
    const suite = await prisma.testSuite.update({ where: { id }, data: body });
    return NextResponse.json(suite);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Record to update not found")) {
      return NextResponse.json({ error: "Suite no encontrada." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    await prisma.testSuite.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    if (message.includes("Record to delete does not exist")) {
      return NextResponse.json({ error: "Suite no encontrada." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
