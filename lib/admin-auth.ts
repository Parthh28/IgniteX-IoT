import crypto from 'crypto';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';

const DEFAULT_ADMIN_EMAIL = 'revaiotclub@gmail.com';

export function getAdminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies whether the current request is from a signed-in Supabase Auth Admin
 * whose email matches ADMIN_EMAIL.
 */
export async function isAdminAuthenticated(): Promise<boolean> {
  return isSupabaseAdminSession();
}

/** True only when signed into a real Supabase Auth Admin session (can perform RLS writes). */
export async function isSupabaseAdminSession(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return Boolean(
      user?.email && safeEqual(getAdminEmail(), user.email.toLowerCase())
    );
  } catch {
    return false;
  }
}
