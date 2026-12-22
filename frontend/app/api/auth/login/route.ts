import { NextRequest, NextResponse } from 'next/server';
import { BACKEND_URL, SESSION_COOKIE } from '@/lib/session';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');

  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json(
      { message: 'Origem não autorizada.' },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();

    if (
      typeof body.email !== 'string' ||
      typeof body.password !== 'string'
    ) {
      return NextResponse.json(
        { message: 'Informe o e-mail e a senha.' },
        { status: 400 },
      );
    }

    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: body.email.trim(),
        password: body.password,
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
      return NextResponse.json(
        { message: 'Não foi possível realizar o login.' },
        { status: response.status },
      );
    }

    const data = await response.json();

    if (typeof data.accessToken !== 'string') {
      return NextResponse.json(
        { message: 'Resposta de autenticação inválida.' },
        { status: 502 },
      );
    }

    const result = NextResponse.json({
      user: data.user,
    });

    result.cookies.set(SESSION_COOKIE, data.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 900,
    });

    return result;
  } catch {
    return NextResponse.json(
      { message: 'Serviço de autenticação indisponível.' },
      { status: 503 },
    );
  }
}
