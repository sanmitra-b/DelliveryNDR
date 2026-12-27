import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { TMS_SANDBOX_URL } from './lib/tms';

/** Allow public review of the synthetic sandbox. Protect other TMS deployments. */
export function proxy(request: NextRequest) {
  const tmsBaseUrl = (process.env.TMS_BASE_URL ?? TMS_SANDBOX_URL).replace(/\/$/, '');
  if (tmsBaseUrl === TMS_SANDBOX_URL && process.env.REQUIRE_OPS_LOGIN !== 'true') {
    return NextResponse.next();
  }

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
