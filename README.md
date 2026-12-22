# MAAR Sound Flow

Free, in-browser transcription with timestamps. Upload a file, load a direct link, or record.

Built on [OpenAI Whisper](https://github.com/openai/whisper) running through [Transformers.js](https://github.com/huggingface/transformers.js). The on-device options need no server or API key; the model and libraries download from public CDNs.

## Cloud mode (optional)
On GitHub Pages, each user pastes their own Groq key into the app. It is not saved, and is sent only to Groq.

For a shared key instead, deploy to Vercel:

Uses Whisper large-v3 on Groq through `api/transcribe.js`.
1. Create a key at console.groq.com.
2. Import this repo into Vercel.
3. Add the environment variable `GROQ_API_KEY` and redeploy.

The endpoint is public, so anyone who finds it can use up your quota. Keep the key on the free plan, or add rate limiting before enabling billing.

## Run
GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.
Locally: `python3 -m http.server` (opening the file directly will not work).

## Tips
Speak clearly, use a quiet room, and pick the correct spoken language.

## Limits
- Accuracy and timestamp precision depend on the audio and model; no fixed percentage is guaranteed. Check important transcripts.
- Links must be direct media files that allow cross-origin access (not YouTube).
- Long files need plenty of memory and time.
