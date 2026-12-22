import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
env.allowLocalModels = false;
let asr, loaded;
onmessage = async ({ data: { audio, model, language } }) => {
  try {
    if (model === 'cloud') throw new Error('Old files are cached. Hard refresh the page and try again.');
    const gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null));
    if (model.includes('turbo') && !gpu) throw new Error('The Best model needs WebGPU (recent Chrome or Edge on a capable computer). Choose Better instead.');
    if (loaded !== model) {
      await asr?.dispose(); loaded = null;
      asr = await pipeline('automatic-speech-recognition', model, {
        device: gpu ? 'webgpu' : 'wasm',
        dtype: gpu ? { encoder_model: model.includes('turbo') ? 'fp16' : 'fp32', decoder_model_merged: 'q4' } : 'q8',
        progress_callback: p => p.status === 'progress' && postMessage({ status: `Downloading model: ${p.file} ${Math.round(p.progress)}%` })
      });
      loaded = model;
    }
    postMessage({ status: 'Transcribing. Keep this tab open; long files take a while.' });
    const out = await asr(audio, { language, task: 'transcribe', return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ chunks: out.chunks });
  } catch (e) { postMessage({ error: e.message }); }
};
