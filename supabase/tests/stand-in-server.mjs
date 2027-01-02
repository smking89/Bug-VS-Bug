// A stand-in for Supabase on this computer, for playing the game against the real server code without the
// internet: guest sign-in, and the functions in "public" called the way the web API calls them.
// Started by: supabase/tests/run.sh serve [port]
import { spawnSync } from 'node:child_process';
import http from 'node:http';

const [dir, port = '54999'] = process.argv.slice(2);
const TYPES = { p_name: 'text', p_save: 'jsonb', p_creatures: 'text[]', p_code: 'text', p_reward: 'text', p_ref: 'text', p_pack: 'text', p_request: 'uuid', p_player: 'uuid', p_friend: 'uuid', p_trade: 'uuid', p_cards: 'bigint[]', p_version: 'int', p_text: 'text', p_kind: 'text', p_what: 'text', p_amount: 'int', p_finish: 'text', p_note: 'text', p_gifts: 'bigint[]', p_most: 'int' };
const NOTHING = ['accept_friend', 'remove_friend', 'cancel_trade', 'delete_my_account'];
const sql = (query) => {
  const r = spawnSync('psql', ['-h', dir, '-U', 'postgres', '-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' });
  if (r.status) throw new Error((r.stderr.match(/ERROR:\s+(.*)/) ?? [, r.stderr])[1].trim());
  // psql prints every statement's answer: the last line is the one asked for.
  return r.stdout.trim().split('\n').pop();
};
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const session = (id) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: id, role: 'authenticated', is_anonymous: true, exp, aud: 'authenticated' })}.stand-in`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: id,
    user: { id, aud: 'authenticated', role: 'authenticated', email: '', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
};
const who = (q) => { try { return JSON.parse(Buffer.from((q.headers.authorization ?? '').split('.')[1] ?? '', 'base64url').toString()).sub; } catch { return undefined; } };

http.createServer((q, r) => {
  const send = (status, body) => { r.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }); r.end(body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)); };
  if (q.method === 'OPTIONS') return send(204);
  let text = '';
  q.on('data', (d) => { text += d; }).on('end', () => {
    try {
      const url = new URL(q.url, 'http://x'), body = text ? JSON.parse(text) : {};
      if (url.pathname === '/auth/v1/signup') return send(200, session(sql('insert into auth.users default values returning id')));
      if (url.pathname === '/auth/v1/token') return send(200, session(body.refresh_token));
      if (url.pathname === '/auth/v1/logout') return send(204);
      // Only here, never on the real server: the play script names the game's owner.
      if (url.pathname === '/test/owner') return send(200, sql(`update game.players set owner = true where name = $n$${url.searchParams.get('name')}$n$ returning to_jsonb(name)`));
      if (url.pathname === '/auth/v1/user') return send(200, session(who(q)).user);
      const does = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1], me = who(q);
      if (!does) return send(404, { message: 'not here' });
      if (!/^[0-9a-f-]{36}$/.test(me ?? '')) return send(401, { code: '42501', message: `permission denied for function ${does}` });
      const tag = `$j${Math.random().toString(36).slice(2)}$`, args = Object.keys(body).map((k) => {
        const type = TYPES[k], from = `(${tag}${JSON.stringify(body)}${tag}::jsonb)`;
        if (!type) throw new Error(`unknown argument ${k}`);
        return `${k} => ${type === 'jsonb' ? `${from} -> '${k}'` : type.endsWith('[]') ? `array(select jsonb_array_elements_text(${from} -> '${k}'))::${type}` : `(${from} ->> '${k}')::${type}`}`;
      });
      const out = sql(`set role authenticated; select set_config('request.jwt.claim.sub', '${me}', false); select ${NOTHING.includes(does) ? `public.${does}(${args})` : `coalesce(to_jsonb(public.${does}(${args})), 'null')`}`);
      send(200, NOTHING.includes(does) ? 'null' : out);
    } catch (e) { send(400, { code: 'P0001', message: e.message }); }
  });
}).listen(+port, '127.0.0.1', () => console.log(`Stand-in server on http://127.0.0.1:${port}`));
