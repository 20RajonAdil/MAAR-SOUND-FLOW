const $ = id => document.getElementById(id);
const LANGS = { en:'English', bn:'Bengali', hi:'Hindi', ur:'Urdu', pa:'Punjabi', ar:'Arabic', gu:'Gujarati', ta:'Tamil', te:'Telugu', mr:'Marathi', ml:'Malayalam', kn:'Kannada', ne:'Nepali', si:'Sinhala', fa:'Persian', ps:'Pashto', tr:'Turkish', so:'Somali', sw:'Swahili', es:'Spanish', fr:'French', de:'German', it:'Italian', pt:'Portuguese', nl:'Dutch', pl:'Polish', ro:'Romanian', ru:'Russian', uk:'Ukrainian', el:'Greek', sv:'Swedish', zh:'Chinese', ja:'Japanese', ko:'Korean', vi:'Vietnamese', th:'Thai', id:'Indonesian', ms:'Malay', tl:'Tagalog', he:'Hebrew' };
for (const [v, n] of Object.entries(LANGS)) $('lang').add(new Option(n, v));
const RTL = ['ur','ar','fa','ps','he'];
let blob, segments = [], busy = false, recorder, tick, worker, doneLang = 'en';

const say = t => $('status').textContent = t;
const ready = () => $('go').disabled = busy || !blob || !$('lang').value;
$('lang').onchange = ready;
$('model').onchange = () => $('keyrow').hidden = $('model').value !== 'cloud';

function setAudio(b) {
  blob = b;
  if ($('player').src) URL.revokeObjectURL($('player').src);
  $('player').src = URL.createObjectURL(b); $('player').hidden = false;
  segments = []; $('out').replaceChildren(); $('export').hidden = true;
  say('Audio ready. Choose the spoken language, then press Transcribe.'); ready();
}
$('file').onchange = e => e.target.files[0] && setAudio(e.target.files[0]);

$('load').onclick = async () => {
  say('Loading link…');
  try {
    const r = await fetch($('url').value.trim());
    if (!r.ok || /text\/html/.test(r.headers.get('content-type'))) throw 0;
    setAudio(await r.blob());
  } catch { say('That link could not be loaded. It must point straight to an audio or video file on a site that allows access. YouTube and social links will not work, so download the file and upload it.'); }
};

$('rec').onclick = async () => {
  if (recorder?.state === 'recording') return recorder.stop();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const parts = []; let secs = 0;
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => parts.push(e.data);
    recorder.onstop = () => {
      clearInterval(tick); stream.getTracks().forEach(t => t.stop());
      $('rec').textContent = 'Start recording'; $('timer').textContent = '';
      setAudio(new Blob(parts, { type: recorder.mimeType }));
    };
    recorder.start(); $('rec').textContent = 'Stop recording';
    $('timer').textContent = 'Recording. Speak clearly.';
    tick = setInterval(() => $('timer').textContent = `Recording ${stamp(++secs).slice(0, 8)}. Speak clearly.`, 1000);
  } catch { say('Microphone unavailable. Allow microphone access in your browser and try again.'); }
};

function stamp(s, sep = '.') {
  const ms = Math.round(s * 1000), p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
}

async function decode(b) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const a = await ctx.decodeAudioData(await b.arrayBuffer());
    const mono = new Float32Array(a.length);
    for (let c = 0; c < a.numberOfChannels; c++) a.getChannelData(c).forEach((v, i) => mono[i] += v / a.numberOfChannels);
    return { mono, duration: a.duration };
  } finally { ctx.close(); }
}

function finish(msg) { busy = false; ready(); say(msg); }

$('go').onclick = async () => {
  busy = true; ready(); say('Reading audio…');
  let audio;
  try { audio = await decode(blob); }
  catch { return finish('This file could not be read. Try MP3, WAV or M4A.'); }
  const source = blob, lang = $('lang').value;
  if ($('model').value === 'cloud') {
    doneLang = lang; segments = []; render(); say('Sending audio to the cloud…');
    try {
      await cloudTranscribe(audio.mono, lang, $('key').value.trim(), (part, done) => {
        if (source !== blob) throw new Error('Audio changed. Press Transcribe again.');
        segments.push(...part); render(); say(`Transcribing: ${Math.round(done * 100)}%`);
      });
      finish(segments.length ? 'Done. Check it against the audio; you can tap any text to correct it.' : 'No speech was found.');
    } catch (e) { finish(e.message + (segments.length ? ' The transcript below is incomplete.' : '')); }
    return;
  }
  if (!worker) worker = new Worker('worker.js?v=3', { type: 'module' });
  worker.onerror = () => { worker = null; finish('The transcription engine failed to load. Check your connection and reload.'); };
  worker.onmessage = ({ data }) => {
    if (data.status) return say(data.status);
    if (data.error) return finish(data.error);
    if (source !== blob) return finish('Audio changed. Press Transcribe again.');
    doneLang = lang;
    segments = data.chunks.filter(c => c.text.trim()).map(c => ({ start: c.timestamp[0], end: c.timestamp[1] ?? audio.duration, text: c.text.trim() }));
    render();
    finish(segments.length ? 'Done. Check it against the audio; you can tap any text to correct it.' : 'No speech was found.');
  };
  worker.postMessage({ audio: audio.mono, model: $('model').value, language: lang }, [audio.mono.buffer]);
};

function render() {
  $('out').replaceChildren(...segments.map(s => {
    const row = document.createElement('div'), b = document.createElement('button'), p = document.createElement('p');
    row.className = 'seg';
    b.textContent = stamp(s.start).slice(0, 8);
    b.onclick = () => { $('player').currentTime = s.start; $('player').play(); };
    p.textContent = s.text; p.contentEditable = 'true'; p.dir = 'auto'; p.lang = doneLang;
    p.oninput = () => s.text = p.innerText.trim();
    row.append(b, p); return row;
  }));
  $('export').hidden = !segments.length;
}

function save(data, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const line = s => `[${stamp(s.start)} - ${stamp(s.end)}] ${s.text}`;
const cues = sep => segments.map((s, i) => `${i + 1}\n${stamp(s.start, sep)} --> ${stamp(s.end, sep)}\n${s.text.replace(/\n+/g, '\n')}\n`).join('\n');

$('export').onclick = async e => {
  const x = e.target.dataset.x;
  const text = () => new Blob([segments.map(line).join('\n')], { type: 'text/plain;charset=utf-8' });
  if (x === 'pdf') print();
  if (x === 'txt') save(text(), 'transcript.txt');
  if (x === 'copy') navigator.clipboard.writeText(segments.map(line).join('\n')).then(() => say('Copied.'), () => say('Copy was blocked. Download the text file instead.'));
  if (x === 'srt') save(new Blob([cues(',')]), 'transcript.srt');
  if (x === 'vtt') save(new Blob(['WEBVTT\n\n' + cues('.')]), 'transcript.vtt');
  if (x === 'docx') {
    if (!window.docx) return say('The Word library did not load. Check your connection and reload.');
    const { Document, Packer, Paragraph, TextRun } = docx, rtl = RTL.includes(doneLang);
    const children = segments.map(s => new Paragraph({ bidirectional: rtl, children: [
      new TextRun({ text: `[${stamp(s.start)}] `, bold: true }), new TextRun({ text: s.text, rightToLeft: rtl })] }));
    save(await Packer.toBlob(new Document({ sections: [{ children }] })), 'transcript.docx');
  }
};
