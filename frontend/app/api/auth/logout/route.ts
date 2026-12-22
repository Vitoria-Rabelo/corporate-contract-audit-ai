import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, isTrustedOrigin, getAppOrigin } from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json(
      { message: "Origem não autorizada." },
      { status: 403 },
    );
  }

  const response = NextResponse.redirect(
    new URL("/login", getAppOrigin()),
    303,
  );

  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
