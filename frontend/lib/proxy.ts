import { NextRequest, NextResponse } from 'next/server';
import { BACKEND_URL, SESSION_COOKIE } from './session';

export async function forwardAuthenticatedPost(
  request: NextRequest,
  path: string,
) {
  const origin = request.headers.get('origin');

  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json(
      { message: 'Origem não autorizada.' },
      { status: 403 },
    );
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return NextResponse.json(
      { message: 'Sessão expirada.' },
      { status: 401 },
    );
  }

  try {
    const body = await request.text();

    if (body.length > 16000) {
      return NextResponse.json(
        { message: 'Requisição muito extensa.' },
        { status: 413 },
      );
    }

    const upstream = await fetch(`${BACKEND_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body,
      cache: 'no-store',
      signal: request.signal,
    });

    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('Content-Type') ??
          'application/json',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch {
    return NextResponse.json(
      { message: 'Backend indisponível.' },
      { status: 503 },
    );
  }
}
