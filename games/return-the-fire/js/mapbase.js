// 每個地方共用的尺寸和小工具。座標是像素，y 往下。T＝一格 16。
export const T = 16, MW = 2720, MH = 1344, CELL = 4, GW = MW / CELL, GH = MH / CELL;
export const CELLAR = 832, FERRY = 1104, POST = 1984; // x 比 CELLAR 大的是地窖，比 FERRY 大的是渡口，比 POST 大的是郵站
export const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = q => q * q * (3 - 2 * q), m = (p, q, r) => p + (q - p) * r; return m(m(hash(a, b), hash(a + 1, b), s(u)), m(hash(a, b + 1), hash(a + 1, b + 1), s(u)), s(v)); };
export const sdRect = (x, y, [a, b, c, d]) => { const dx = Math.max(a - x, x - c), dy = Math.max(b - y, y - d); return Math.max(dx, dy) > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy); };
export const sdSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k); };
export const zone = x => x >= POST ? 3 : x >= FERRY ? 2 : x >= CELLAR - 60 ? 1 : 0;
