import { cookies } from 'next/headers';

export const BACKEND_URL =
  process.env.BACKEND_URL ?? 'http://127.0.0.1:3000';

export const SESSION_COOKIE = 'contract_audit_session';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'AUDITOR' | 'READ_ONLY';
  regionalId: string;
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${BACKEND_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    return response.json();
  } catch {
    return null;
  }
}
