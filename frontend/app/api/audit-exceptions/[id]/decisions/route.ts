import { NextRequest } from 'next/server';
import { forwardAuthenticatedPost } from '@/lib/proxy';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  return forwardAuthenticatedPost(
    request,
    `/audit-exceptions/${encodeURIComponent(id)}/decisions`,
  );
}
