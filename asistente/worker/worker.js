// Respaldo LLM del asistente de Galera: Cloudflare Worker con Workers AI (plan gratuito, hay tope diario).
// Solo para aprender: la página lo usa únicamente cuando la búsqueda no encontró nada y la persona activó la casilla.
// Recibe { pregunta, contexto: [texto] }, responde { respuesta }. Sin guardar nada: no hay KV ni base, no se registra el texto.
const PERMITIDOS = ['https://galera.com.ar', 'https://prueba.galera.com.ar'];
const TOPE_IP = 20;                  // preguntas por IP y por isolate (aproximado: no hay estado compartido; el tope real es el diario de Workers AI)
const vistas = new Map();

const SISTEMA = 'Sos el asistente de Galera, un sitio para estudiantes de la carrera de Edición de la UBA. Respondé en español rioplatense, en 3 oraciones como máximo, ' +
  'usando SOLO el contexto que te paso. Si el contexto no alcanza, decí que no lo sabés y sugerí revisar la fuente oficial. No inventes fechas, aulas ni nombres.';

export default {
  async fetch(req, env) {
    const origen = req.headers.get('origin') || '';
    const cors = { 'access-control-allow-origin': PERMITIDOS.includes(origen) ? origen : PERMITIDOS[0], 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', vary: 'origin' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || !PERMITIDOS.includes(origen)) return new Response('no', { status: 403, headers: cors });

    const ip = req.headers.get('cf-connecting-ip') || '?';
    const n = (vistas.get(ip) || 0) + 1; vistas.set(ip, n); if (vistas.size > 5000) vistas.clear();
    if (n > TOPE_IP) return Response.json({ respuesta: null }, { status: 429, headers: cors });

    let cuerpo; try { cuerpo = await req.json(); } catch { return new Response('json', { status: 400, headers: cors }); }
    const pregunta = String(cuerpo.pregunta || '').slice(0, 300);
    const contexto = (Array.isArray(cuerpo.contexto) ? cuerpo.contexto : []).slice(0, 5).map(s => String(s).slice(0, 700)).join('\n- ');
    if (!pregunta) return new Response('vacío', { status: 400, headers: cors });

    try {
      const r = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [{ role: 'system', content: SISTEMA }, { role: 'user', content: 'Contexto:\n- ' + (contexto || '(vacío)') + '\n\nPregunta: ' + pregunta }],
        max_tokens: 220,
      });
      return Response.json({ respuesta: String(r.response || '').slice(0, 1200) }, { headers: cors });
    } catch { return Response.json({ respuesta: null }, { status: 502, headers: cors }); }
  },
};
