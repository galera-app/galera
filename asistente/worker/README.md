# Respaldo LLM del asistente (opcional, para aprender)

El asistente (`/asistente/`) responde solo con búsqueda sobre `datos/`: sin IA, sin red, sin costo. Este Worker es un respaldo **apagado por defecto**: cuando la búsqueda no encuentra nada y la persona marca la casilla, la página le manda la pregunta y los fragmentos que sí encontró, y el modelo redacta una respuesta acotada a ese contexto.

## Costo y límites
Workers AI tiene un cupo diario gratuito (hoy 10 000 «neuronas»; confirmar en el panel de Cloudflare, cambia). Si se agota, el Worker devuelve error y la página dice que la IA no respondió: no cobra por sorpresa mientras no se active un plan pago. `max_tokens` está en 220 y el contexto en 5 fragmentos de 700 caracteres.

## Privacidad
Con la casilla marcada, la pregunta y el contexto salen a Cloudflare. El Worker no guarda ni registra el texto. La página lo avisa antes de que la persona lo active.

## Activarlo
1. `cd asistente/worker && npx wrangler deploy` (cuenta de Cloudflare con Workers AI).
2. En `asistente/asistente.js`, pegar la URL del Worker en `LLM_URL`.
3. Sumar esa URL a `connect-src` de la CSP `estatica` en `marco/sitio.json` (y a `_headers`), y correr `python tools/armar.py`.
4. Probar en `prueba.galera.com.ar`. El tope por IP del Worker es aproximado (sin estado compartido); el tope real es el del cupo diario.
