# MAAR Sound Flow

Free, in-browser transcription with timestamps. Upload a file, load a direct link, or record.

Built on [OpenAI Whisper](https://github.com/openai/whisper) running through [Transformers.js](https://github.com/huggingface/transformers.js). No server or API key. Audio is processed on your device; the model and libraries download from public CDNs.

## Run
GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.
Locally: `python3 -m http.server` (opening the file directly will not work).

## Tips
Speak clearly, use a quiet room, and pick the correct spoken language.

## Limits
- Accuracy and timestamp precision depend on the audio and model; no fixed percentage is guaranteed. Check important transcripts.
- Links must be direct media files that allow cross-origin access (not YouTube).
- Long files need plenty of memory and time.
