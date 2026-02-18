import { NextRequest, NextResponse } from 'next/server';

const canonicalHost = (process.env.CANONICAL_HOST || '').trim().toLowerCase();
const forceHttps = process.env.FORCE_HTTPS === 'true';

function stripPort(host: string) {
  return host.replace(/:\d+$/, '');
}

export function middleware(request: NextRequest) {
  if (process.env.NODE_ENV !== 'production') {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  const incomingHostHeader =
    request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host;
  const incomingHost = stripPort(incomingHostHeader.split(',')[0].trim().toLowerCase());
  const incomingProtoHeader =
    request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '');
  const incomingProto = incomingProtoHeader.split(',')[0].trim().toLowerCase();

  let shouldRedirect = false;

  if (canonicalHost && incomingHost !== canonicalHost) {
    url.host = canonicalHost;
    shouldRedirect = true;
  }

  if (forceHttps && incomingProto !== 'https') {
    url.protocol = 'https';
    shouldRedirect = true;
  }

  if (!shouldRedirect) {
    return NextResponse.next();
  }

  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
