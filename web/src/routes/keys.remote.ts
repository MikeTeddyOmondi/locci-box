import { command, query } from '$app/server';
import { error } from '@sveltejs/kit';
import * as v from 'valibot';
import { requireAuth } from '$lib/server/box-api';
import { AuthUnavailableError, issuerFetch, networkCause } from '$lib/server/locci-auth';
import type { ApiKeySummary } from '$lib/types';

/**
 * Locci API keys, as locci-platform's keys.remote.ts manages them: issued and
 * revoked by Locci Auth, with the signed-in user's access token. A key works on
 * every Locci service; the Locci Box API, its MCP server and the CLI take it as
 * `Authorization: Bearer locci_sk_live_...` and trade it at Locci Auth.
 */

/**
 * A call to Locci Auth as the signed-in user, through `issuerFetch`, so it goes
 * to LOCCI_AUTH_INTERNAL_ORIGIN like sign-in does and a dropped connection is
 * retried. Before, this fetched the public issuer URL directly: a console whose
 * sign-in worked through the internal origin still failed here.
 *
 * The console checks sessions against the issuer's signing keys, which it keeps
 * once fetched, so a session can look valid here while Locci Auth refuses it.
 * A 401 from Locci Auth is passed on as a 401, and the keys page offers to sign
 * in again (a `query` may not clear the session cookies itself).
 */
async function authFetch(path: string, init: RequestInit = {}) {
	const { accessToken } = requireAuth();
	let res: Response;
	try {
		res = await issuerFetch(path, {
			...init,
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}`, ...init.headers }
		});
	} catch (err) {
		if (!(err instanceof AuthUnavailableError)) throw err;
		error(503, `Could not reach Locci Auth (${networkCause(err.cause)}). Try again in a moment.`);
	}
	if (res.status === 401) error(401, 'Locci Auth no longer accepts this session. Sign in again to manage your keys.');
	if (!res.ok) {
		const detail = await res.text().catch(() => '');
		error(res.status === 404 ? 404 : 502, detail || res.statusText);
	}
	return res;
}

export const getApiKeys = query(async () => {
	const body = (await (await authFetch('/keys')).json()) as { keys?: ApiKeySummary[] };
	return body.keys ?? [];
});

/**
 * Create a key. The plaintext in the result is the only time it exists outside
 * the caller's hands: Locci Auth stores a hash. `expiresInDays: null` is never.
 */
export const createApiKey = command(
	v.object({
		name: v.pipe(v.string(), v.trim(), v.nonEmpty('Name the key'), v.maxLength(64)),
		expiresInDays: v.nullable(v.picklist([30, 90, 365]))
	}),
	async ({ name, expiresInDays }) => {
		const res = await authFetch('/keys', { method: 'POST', body: JSON.stringify({ name, expiresInDays }) });
		const body = (await res.json()) as { key: string; summary: ApiKeySummary };
		await getApiKeys().refresh();
		return body;
	}
);

/** Revoked rather than deleted, so a key seen in a log later can be explained. */
export const revokeApiKey = command(v.string(), async (id) => {
	await authFetch(`/keys/${encodeURIComponent(id)}`, { method: 'DELETE' });
	await getApiKeys().refresh();
	return { success: true as const, id };
});
