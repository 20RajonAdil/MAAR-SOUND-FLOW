// Vercel function: keeps GROQ_API_KEY on the server.
const reply = (error, status) => Response.json({ error }, { status });

export async function POST(request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return reply('Cloud mode is not set up: GROQ_API_KEY is missing.', 500);
  let input;
  try { input = await request.formData(); } catch { return reply('Invalid upload.', 400); }
  const file = input.get('file'), language = input.get('language');
  if (!file?.size || file.size > 4_000_000 || !/^[a-z]{2}$/.test(language)) return reply('Invalid audio or language.', 400);
  const body = new FormData();
  body.append('file', file, 'chunk.wav');
  body.append('model', 'whisper-large-v3');
  body.append('language', language);
  body.append('response_format', 'verbose_json');
  body.append('temperature', '0');
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body });
  if (r.status === 429) return reply('The free cloud limit has been reached. Try later or use an on-device option.', 429);
  if (!r.ok) return reply(`Cloud transcription failed (${r.status}).`, 502);
  const { segments = [] } = await r.json();
  return Response.json({ segments: segments.map(({ start, end, text }) => ({ start, end, text })) });
}
