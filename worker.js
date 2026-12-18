import { env, pipeline } from './vendor/transformers.min.js';

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = new URL('./models/', import.meta.url).href;
env.useBrowserCache = false;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;

let recognize;
self.onmessage = async ({ data: { audio, language } }) => {
  try {
    recognize ??= await pipeline('automatic-speech-recognition', 'whisper-base', {
      device: 'wasm', dtype: 'q8'
    });
    const { text } = await recognize(audio, {
      language, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5
    });
    self.postMessage({ text: text.trim() });
  } catch (error) {
    console.error(error);
    self.postMessage({ error: true });
  }
};
