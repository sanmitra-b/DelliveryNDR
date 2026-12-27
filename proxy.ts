import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';

/** Protect the operator console. Evaluation and scheduler endpoints have separate controls. */
export function proxy(request: NextRequest) {
  const user = process.env.OPS_USERNAME;
  const password = process.env.OPS_PASSWORD;
  if (!user || !password) {
    return new NextResponse('Operator access is not configured.', { status: 503 });
  }
  const expected = Buffer.from(`Basic ${Buffer.from(`${user}:${password}`, 'utf8').toString('base64')}`);
  const actual = Buffer.from(request.headers.get('authorization') || '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new NextResponse('Sign in to the operations desk.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Dellivery NDR Desk", charset="UTF-8"', 'Cache-Control': 'no-store' } });
  }
  return NextResponse.next();
}

export const config = { matcher: ['/', '/ops/:path*', '/api/ops/:path*'] };
