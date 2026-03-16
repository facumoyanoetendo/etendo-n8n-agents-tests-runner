import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const cases = await prisma.testSuiteCase.findMany({
    where: { suiteId: id },
    orderBy: { order: "asc" },
    include: { testCase: true },
  });
  return NextResponse.json(cases);
}

// Replace all cases in a suite (full sync)
export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  let body: { cases?: { testCaseId: string; order: number }[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (!Array.isArray(body.cases)) {
    return NextResponse.json({ error: "cases debe ser un array de { testCaseId, order }." }, { status: 400 });
  }

  const suite = await prisma.testSuite.findUnique({ where: { id } });
  if (!suite) return NextResponse.json({ error: "Suite no encontrada." }, { status: 404 });

  // Transaction: delete existing, create new
  await prisma.$transaction([
    prisma.testSuiteCase.deleteMany({ where: { suiteId: id } }),
    ...body.cases.map((c, idx) =>
      prisma.testSuiteCase.create({
        data: { suiteId: id, testCaseId: c.testCaseId, order: c.order ?? idx },
      }),
    ),
  ]);

  const updated = await prisma.testSuiteCase.findMany({
    where: { suiteId: id },
    orderBy: { order: "asc" },
    include: { testCase: true },
  });
  return NextResponse.json(updated);
}
