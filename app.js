const byId = id => document.getElementById(id);
const language = byId('language');
const enlarge = byId('enlarge');
const player = new Audio();
const notice = byId('notice');
const reminder = notice.textContent;
const isApp = location.origin === 'https://appassets.androidplatform.net';
const maxBytes = 25 * 1024 * 1024;
const tooLarge = 'Il file è troppo grande. Scegli un audio fino a 25 MB.';
const unreadable = 'Non riesco ad aprire questo audio. Prova a scaricarlo di nuovo o scegli un altro file.';
const unavailable = 'Non riesco a trascrivere. Chiudi le altre app e riprova. Controlla che il browser sia aggiornato.';
const noSpeech = 'Non sento parole chiare. Prova con un vocale in cui si sente bene la voce.';
let worker, currentFile, job = 0;

function setLarge(large) {
  document.documentElement.classList.toggle('large', large);
  enlarge.querySelector('span').textContent = large ? 'Testo normale' : 'Testo grande';
  enlarge.querySelector('b').textContent = large ? 'A−' : 'A+';
}
try { setLarge(localStorage.getItem('large') === 'true'); } catch {}
enlarge.onclick = () => {
  const large = !document.documentElement.classList.contains('large');
  setLarge(large);
  try { localStorage.setItem('large', large); } catch {}
};

byId('android').hidden = !isApp;
byId('desktop').hidden = isApp;
byId('help').ontoggle = event => {
  if (event.target.open) event.target.scrollIntoView({ block: 'nearest' });
};

function show(id) {
  for (const section of document.querySelectorAll('section')) section.hidden = section.id !== id;
  byId('settings').hidden = id === 'busy' || id === 'problem';
  byId('help').open = false;
  byId('help').hidden = id !== 'home';
  byId(id).querySelector('h1').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function clearAudio() {
  player.pause();
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute('src');
  currentFile = null;
  byId('text').textContent = '';
}

function home() {
  job++;
  if (!byId('busy').hidden) {
    worker?.terminate();
    worker = null;
  }
  clearAudio();
  show('home');
}

function fail(message) {
  worker?.terminate();
  worker = null;
  clearAudio();
  byId('problem').querySelector('p').textContent = message;
  show('problem');
}

async function transcribe(source) {
  const id = ++job;
  clearAudio();
  show('busy');
  try {
    let file = source;
    if (typeof source === 'string') {
      const response = await fetch(source, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      // Shared Android streams can have no declared size.
      const reader = response.body.getReader();
      const parts = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (id !== job || size > maxBytes) {
          reader.cancel();
          if (id === job) fail(tooLarge);
          return;
        }
        parts.push(value);
      }
      file = new Blob(parts, { type: response.headers.get('Content-Type') || '' });
    }
    if (id !== job) return;
    if (file.size > maxBytes) return fail(tooLarge);
    if (!file.size) return fail(unreadable);
    const context = new OfflineAudioContext(1, 1, 16000);
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    if (id !== job) return;
    if (decoded.duration > 600) return fail('Il vocale è troppo lungo. Scegli un audio fino a 10 minuti.');
    const audio = decoded.getChannelData(0).slice();
    if (decoded.numberOfChannels > 1) {
      const right = decoded.getChannelData(1);
      for (let i = 0; i < audio.length; i++) audio[i] = (audio[i] + right[i]) / 2;
    }
    if (!audio.some(sample => Math.abs(sample) > 0.001)) return fail(noSpeech);
    currentFile = file;
    player.src = URL.createObjectURL(file);
    worker ??= new Worker('worker.js', { type: 'module' });
    worker.onerror = () => fail(unavailable);
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(unavailable);
      if (!data.text) return fail(noSpeech);
      byId('text').textContent = data.text;
      byId('copy').querySelector('span').textContent = 'Copia testo';
      notice.textContent = reminder;
      show('result');
    };
    worker.postMessage({ audio, language: language.value }, [audio.buffer]);
  } catch {
    if (id === job) fail(currentFile ? unavailable : unreadable);
  }
}

byId('choose').onclick = () => byId('file').click();
byId('file').onchange = event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (file) transcribe(file);
};
byId('sample').onclick = () => {
  language.value = 'it';
  transcribe('esempio.opus');
};
language.onchange = () => {
  if (currentFile) transcribe(currentFile);
};
byId('cancel').onclick = byId('back').onclick = byId('again').onclick = home;

byId('copy').onclick = async () => {
  const text = byId('text');
  try {
    await navigator.clipboard.writeText(text.textContent);
  } catch {
    window.getSelection().selectAllChildren(text);
    if (!document.execCommand('copy')) {
      notice.textContent = 'Il testo è selezionato. Usa il comando Copia del dispositivo.';
      return;
    }
    window.getSelection().removeAllRanges();
  }
  byId('copy').querySelector('span').textContent = 'Testo copiato';
};
byId('play').onclick = async () => {
  if (!player.paused) return player.pause();
  try { await player.play(); }
  catch { notice.textContent = 'Non riesco a riprodurre questo audio. Riascoltalo in WhatsApp.'; }
};
player.onplay = () => { byId('play').querySelector('span').textContent = 'Pausa'; };
player.onpause = () => { byId('play').querySelector('span').textContent = 'Ascolta'; };

if (isApp && location.search === '?shared') transcribe('shared');
