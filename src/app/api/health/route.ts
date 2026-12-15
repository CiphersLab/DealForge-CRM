import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  let database = 'ok';
  try {
    await prisma.counter.findFirst();
  } catch {
    database = 'unreachable';
  }
  return NextResponse.json({
    status: database === 'ok' ? 'ok' : 'degraded',
    database,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    uptime: process.uptime(),
  });
}
