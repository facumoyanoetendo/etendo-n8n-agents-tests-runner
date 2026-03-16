import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TestRunStatus } from "@/generated/prisma/enums";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const { status } = body as { status?: string };
  const allowed: TestRunStatus[] = [TestRunStatus.failed, TestRunStatus.stopped];
  if (!status || !allowed.includes(status as TestRunStatus)) {
    return NextResponse.json({ error: `status debe ser uno de: ${allowed.join(", ")}` }, { status: 400 });
  }

  try {
    const run = await prisma.testRun.update({
      where: { id },
      data: { status: status as TestRunStatus, finishedAt: new Date() },
    });
    return NextResponse.json(run);
  } catch {
    return NextResponse.json({ error: "Run no encontrado." }, { status: 404 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    await prisma.testRun.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Run no encontrado." }, { status: 404 });
  }
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const run = await prisma.testRun.findUnique({
    where: { id },
    include: {
      agent: { select: { id: true, name: true, slug: true } },
      suite: { select: { id: true, name: true, slug: true } },
      testResults: {
        include: { testCase: { select: { id: true, name: true, slug: true, description: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!run) return NextResponse.json({ error: "Run no encontrado." }, { status: 404 });
  return NextResponse.json(run);
}
