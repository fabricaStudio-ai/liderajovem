import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class VoiceService {
  isListening = signal<boolean>(false);
  transcript = signal<string>('');
  error = signal<string | null>(null);

  private recognition: {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: (event: { resultIndex: number; results: Record<number, Record<number, { transcript: string }>> }) => void;
    onerror: (event: { error: string }) => void;
    onend: () => void;
    start: () => void;
    stop: () => void;
  } | null = null;

  constructor() {
    this.initRecognition();
  }

  private initRecognition() {
    if (typeof window === 'undefined') return;
    const win = window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown };
    const SpeechRecognitionClass = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRecognitionClass) {
      this.recognition = new SpeechRecognitionClass() as typeof this.recognition;
      if (this.recognition) {
        this.recognition.lang = 'pt-BR';
        this.recognition.continuous = true;
        this.recognition.interimResults = true;

        this.recognition.onresult = (event) => {
          let currentTranscript = '';
          const resultsObj = event.results as unknown as Record<number, Record<number, { transcript: string }>>;
          const keys = Object.keys(resultsObj);
          for (let i = event.resultIndex; i < keys.length; i++) {
            if (resultsObj[i]?.[0]) {
              currentTranscript += resultsObj[i][0].transcript;
            }
          }
          this.transcript.set(currentTranscript);
        };

        this.recognition.onerror = (event: { error: string }) => {
          console.error('Speech recognition error', event.error);
          this.error.set('Erro ao capturar áudio. Tente novamente.');
          this.isListening.set(false);
        };

        this.recognition.onend = () => {
          this.isListening.set(false);
        };
      }
    }
  }

  startListening() {
    if (!this.recognition) {
      this.error.set('Reconhecimento de voz não suportado neste navegador.');
      return;
    }
    this.error.set(null);
    this.transcript.set('');
    this.isListening.set(true);
    try {
      this.recognition.start();
    } catch {
      this.isListening.set(false);
    }
  }

  stopListening() {
    if (this.recognition && this.isListening()) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.isListening.set(false);
    }
  }
}
