const RATE = 16000, MAX = 120 * RATE; // 120 s of 16-bit mono is under Vercel's 4.5 MB body limit

// Cut at the quietest 0.1 s in the last 8 s of a chunk, so words are less likely to be split.
function cutPoint(a, from) {
  if (a.length - from <= MAX) return a.length;
  let best = from + MAX, low = Infinity;
  for (let i = from + MAX - 8 * RATE; i + 1600 <= from + MAX; i += 1600) {
    let sum = 0;
    for (let j = i; j < i + 1600; j++) sum += a[j] * a[j];
    if (sum < low) { low = sum; best = i + 800; }
  }
  return best;
}

function wav(a) {
  const v = new DataView(new ArrayBuffer(44 + a.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + a.length * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, a.length * 2, true);
  a.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Blob([v], { type: 'audio/wav' });
}

async function cloudTranscribe(audio, language, key, onPart) {
  for (let from = 0; from < audio.length;) {
    const to = cutPoint(audio, from), body = new FormData();
    body.append('file', wav(audio.subarray(from, to)), 'chunk.wav');
    body.append('language', language);
    if (key) {
      body.append('model', 'whisper-large-v3');
      body.append('response_format', 'verbose_json');
      body.append('temperature', '0');
    }
    const r = await fetch(key ? 'https://api.groq.com/openai/v1/audio/transcriptions' : 'api/transcribe',
      { method: 'POST', body, headers: key ? { Authorization: `Bearer ${key}` } : {} });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) throw new Error(data?.error?.message || data?.error || 'Enter your Groq API key, or use the Vercel site.');
    const offset = from / RATE, limit = to / RATE;
    onPart(data.segments.map(s => ({ start: offset + s.start, end: offset + Math.min(s.end, limit), text: s.text.trim() })).filter(s => s.text), to / audio.length);
    from = to;
  }
}
