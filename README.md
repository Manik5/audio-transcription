# Audio Transcription

L’app trascrive i messaggi vocali sul dispositivo. La lingua iniziale è l’italiano. Premi **Prova con un esempio** per ascoltare e leggere un breve messaggio. **Testo grande** ingrandisce l’intera schermata e ricorda la scelta.

## Sul telefono Android

1. Copia `AudioTranscription.apk` sul telefono e aprilo per installarlo. Servono Android 8 o successivo e Android System WebView aggiornato.
2. In WhatsApp tieni premuto un messaggio vocale, tocca i tre puntini e scegli **Condividi**.
3. Tocca **Audio Transcription** e attendi il testo. Se il vocale è già salvato, puoi anche usare **Scegli audio** nell’app.

L’APK include il modello e funziona senza rete. L’app riceve solo il file che scegli. Non accede alle chat o al microfono.

## Sul computer

Con Docker in esecuzione, apri un terminale nella cartella del progetto e avvia

```sh
docker compose up -d --build
```

Apri [Audio Transcription](http://127.0.0.1:8765). In WhatsApp Web apri il menu del messaggio e scegli **Scarica**. Torna all’app, premi **Scegli audio** e seleziona il file in **Download**. Per fermare il servizio usa `docker compose down`.

Il contenitore serve i file della cartella `web` solo sul computer locale. Il browser esegue il riconoscimento senza inviare l’audio al server. Per usare la versione web senza Docker esegui `python3 -m http.server 8765 --bind 127.0.0.1 --directory web` e apri lo stesso indirizzo.

## Uso e limiti

- Usa un browser aggiornato come Chrome o Edge per i vocali Ogg/Opus di WhatsApp. Gli altri formati dipendono dal browser.
- Seleziona un file alla volta, fino a 25 MB e 10 minuti. Lascia la schermata aperta durante la trascrizione. Su dispositivi meno recenti l’attesa può essere lunga.
- Cambiando la lingua sotto il testo avvii una nuova trascrizione. Verifica nomi, orari e numeri con **Ascolta**.
- Premi **Copia testo** prima di uscire se vuoi conservare il messaggio. L’app non salva una cronologia. Il testo copiato rimane negli appunti del dispositivo.

## Sviluppo

Per verificare la versione web in esecuzione, usa Node 22 e Chrome. Imposta `CHROME` se il browser si trova in un percorso diverso da `/usr/bin/google-chrome`.

```sh
npm install --no-save --package-lock=false playwright-core@1.45.3
node test/smoke.cjs
```

Per ricreare l’APK servono JDK 17, zip, Android Platform 35 e Build Tools 35.0.0. Imposta `ANDROID_HOME` e avvia `android/build.sh`. La cartella predefinita per la chiave privata PKCS#8 e il certificato è `../.audio-transcription-signing` con i file `app.pk8` e `app.pem`. Conserva una copia privata. Per gli aggiornamenti usa la stessa chiave e incrementa `android:versionCode`. La chiave resta fuori dal progetto e dall’immagine Docker.

Il riconoscimento usa [Whisper Base multilingue](https://huggingface.co/Xenova/whisper-base/tree/64da57285918e20ea79ea5c88eed7197933abaa8) quantizzato a 8 bit, [Transformers.js 3.8.1](https://www.npmjs.com/package/@huggingface/transformers/v/3.8.1) e ONNX Runtime Web. Il carattere è Atkinson Hyperlegible Next. Le licenze sono in `web/vendor`. L’esempio è una frase sintetizzata con la voce italiana Paola di Piper.
