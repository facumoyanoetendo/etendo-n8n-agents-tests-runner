import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const agentId = searchParams.get("agentId");
  const status = searchParams.get("status");
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (agentId) where.agentId = agentId;
  if (status) where.status = status;

  const whereBase: Record<string, unknown> = {};
  if (agentId) whereBase.agentId = agentId;

  const [runs, total, statusGroups] = await Promise.all([
    prisma.testRun.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        agent: { select: { id: true, name: true, slug: true } },
        suite: { select: { id: true, name: true, slug: true } },
        _count: { select: { testResults: true } },
      },
    }),
    prisma.testRun.count({ where }),
    prisma.testRun.groupBy({
      by: ["status"],
      where: whereBase,
      _count: { _all: true },
    }),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const g of statusGroups) {
    statusCounts[g.status] = g._count._all;
  }

  return NextResponse.json({ runs, total, page, limit, totalPages: Math.ceil(total / limit), statusCounts });
}
