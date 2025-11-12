export default {
	async fetch(request, env: Record<any, any>, ctx): Promise<Response> {
		// 🚀 Leemos las variables desde el entorno (.dev.vars o dashboard)
		const SUPABASE_ORIGIN = env.SUPABASE_ORIGIN;
		const BUCKET_PREFIX = env.BUCKET_PREFIX ?? '/storage/v1/object/public/imagenes';

		const url = new URL(request.url);
		const originUrl = SUPABASE_ORIGIN + BUCKET_PREFIX + url.pathname;

		const cache = caches.default;
		const cacheKey = new Request(originUrl, request);

		// Buscar en caché
		let response = await cache.match(cacheKey);
		if (response) {
			response.headers.set('X-Cache', 'HIT');
			return response;
		}

		// Pedir al origen (Supabase)
		const fetchResp = await fetch(originUrl, {
			headers: {
				'User-Agent': 'Cloudflare-Worker-CDN',
				Accept: 'image/*',
			},
		});

		if (!fetchResp.ok) {
			return new Response(`Error ${fetchResp.status} ${fetchResp.statusText}`, {
				status: fetchResp.status,
			});
		}

		// Guardar en caché y devolver
		response = new Response(fetchResp.body, fetchResp);
		response.headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
		response.headers.set('Access-Control-Allow-Origin', '*');
		response.headers.set('X-Cache', 'MISS');

		ctx.waitUntil(cache.put(cacheKey, response.clone()));

		return response;
	},
} satisfies ExportedHandler<Env>;
