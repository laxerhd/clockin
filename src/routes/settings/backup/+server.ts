import { db } from '$lib/server/db';
import { today } from '$lib/time';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	// A consistent snapshot of the whole database, WAL included.
	const bytes = Uint8Array.from(db.serialize());
	return new Response(bytes, {
		headers: {
			'content-type': 'application/octet-stream',
			'content-disposition': `attachment; filename="clockin-${today()}.db"`
		}
	});
};
