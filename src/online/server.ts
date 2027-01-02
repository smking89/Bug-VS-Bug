// The one door to the server. The game can only ask it to do things; what a player owns is decided there.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SERVER_KEY, SERVER_URL } from './config';

let made: SupabaseClient | undefined;
const server = () => (made ??= createClient(SERVER_URL, SERVER_KEY, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }));

/** `code` is the server's own word for what went wrong, such as "not_fair", or "offline". */
export class ServerError extends Error {
  constructor(public code: string) { super(code); }
}
const codeOf = (e: { message?: string; code?: string; status?: number }) => {
  if (e.code === 'anonymous_provider_disabled' || e.code === 'signup_disabled') return 'closed';
  if (e.code === 'over_request_rate_limit' || e.status === 429) return 'too_fast';
  // The server's own refusals are a single word.
  return /^[a-z_]+$/.test(e.message ?? '') ? e.message! : e.code === 'PGRST301' || e.status === 401 ? 'signed_out' : 'offline';
};

/** Signs this device in. The first time, it gets an account of its own, with no email or password. */
export async function signIn() {
  try {
    const { data } = await server().auth.getSession();
    if (data.session) return;
    const { error } = await server().auth.signInAnonymously();
    if (error) throw error;
  } catch (e) { throw new ServerError(codeOf(e as object)); }
}
/** Forgets the sign-in on this device only. */
export const signOut = () => server().auth.signOut({ scope: 'local' }).then(() => {}, () => {});

export async function call<T>(does: string, args: Record<string, unknown> = {}): Promise<T> {
  let answer;
  try { answer = await server().rpc(does, args); } catch { throw new ServerError('offline'); }
  if (answer.error) throw new ServerError(codeOf({ ...answer.error, status: answer.status }));
  return answer.data as T;
}
