// Draws the app icon straight into PNG files — no image libraries, so the Pi build
// stays small. Run with `npm run icons` after changing the colours below.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const BG = [16, 20, 24];
const FACE = [24, 29, 35];
const ACCENT = [47, 189, 138];

function crc32(buf) {
	let c, crc = 0xffffffff;
	for (let n = 0; n < buf.length; n++) {
		c = (crc ^ buf[n]) & 0xff;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		crc = (crc >>> 8) ^ c;
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([len, body, crc]);
}

function png(size, pixel) {
	const raw = Buffer.alloc(size * (size * 3 + 1));
	let o = 0;
	for (let y = 0; y < size; y++) {
		raw[o++] = 0; // filter: none
		for (let x = 0; x < size; x++) {
			const [r, g, b] = pixel(x + 0.5, y + 0.5, size);
			raw[o++] = r;
			raw[o++] = g;
			raw[o++] = b;
		}
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(size, 0);
	ihdr.writeUInt32BE(size, 4);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 2; // truecolour
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', ihdr),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', Buffer.alloc(0))
	]);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));

/** Anti-aliased clock face: dark plate, accent ring, two hands. */
function draw(x, y, size) {
	const c = size / 2;
	const dx = x - c;
	const dy = y - c;
	const d = Math.hypot(dx, dy);
	const aa = size / 90;

	let col = BG;
	const plate = size * 0.415;
	col = mix(col, FACE, (plate - d) / aa);

	const ringOuter = size * 0.385;
	const ringWidth = size * 0.055;
	const ring = Math.min((ringOuter - d) / aa, (d - (ringOuter - ringWidth)) / aa);
	col = mix(col, ACCENT, ring);

	// hands: 10:10-ish is too cute; point them at "9 to 5"
	const hand = (angleDeg, length, width) => {
		const a = ((angleDeg - 90) * Math.PI) / 180;
		const hx = Math.cos(a);
		const hy = Math.sin(a);
		const along = dx * hx + dy * hy;
		const across = Math.abs(-dx * hy + dy * hx);
		if (along < 0 || along > size * length) return -10;
		return (size * width - across) / aa;
	};
	col = mix(col, ACCENT, hand(0, 0.24, 0.028)); // hour hand, straight up
	col = mix(col, ACCENT, hand(105, 0.31, 0.022)); // minute hand
	col = mix(col, ACCENT, (size * 0.035 - d) / aa); // centre pin

	return col;
}

mkdirSync('static/icons', { recursive: true });
for (const [name, size] of [
	['icon-192.png', 192],
	['icon-512.png', 512],
	['apple-touch-icon.png', 180],
	['maskable-512.png', 512]
]) {
	// The maskable variant keeps the artwork inside the safe zone iOS/Android crop to.
	const scale = name.startsWith('maskable') ? 0.72 : 1;
	writeFileSync(
		`static/icons/${name}`,
		png(size, (x, y, s) => draw((x - s / 2) / scale + s / 2, (y - s / 2) / scale + s / 2, s))
	);
	console.log(`static/icons/${name} (${size}px)`);
}
