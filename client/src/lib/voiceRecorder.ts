// تسجيل الصوت من المتصفح عبر MediaRecorder: بلا مكتبات وبلا مفاتيح.
// حد التسجيل دقيقتان، والتشغيل قبل الإرسال من واجهة الصفحة.

export const VOICE_MAX_DURATION_MS = 120_000;

export interface VoiceRecording {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}

export interface VoiceRecorderSession {
  startedAt: number;
  stop: () => Promise<VoiceRecording>;
  cancel: () => void;
}

export function pickVoiceMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find(candidate => MediaRecorder.isTypeSupported(candidate)) ?? '';
}

export function voiceRecordingSupported(): boolean {
  return typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia)
    && typeof MediaRecorder !== 'undefined';
}

/**
 * يبدأ التسجيل. يرمي Error برسالة عربية مفهومة عند رفض الإذن أو غياب الدعم.
 * onAutoStop يُستدعى مع التسجيل عند بلوغ حد الدقيقتين.
 */
export async function startVoiceRecording(
  onAutoStop?: (recording: VoiceRecording) => void,
): Promise<VoiceRecorderSession> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('هذا المتصفح لا يدعم التسجيل. جرّب Chrome على أندرويد.');
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('هذا المتصفح لا يدعم التسجيل. جرّب Chrome على أندرويد.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    throw new Error('إذن الميكروفون مرفوض. فعّله من إعدادات المتصفح ثم أعد المحاولة.');
  }

  const mimeType = pickVoiceMimeType();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = event => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const startedAt = Date.now();
  let settled = false;
  const stopTracks = () => stream.getTracks().forEach(track => track.stop());

  const buildRecording = (): VoiceRecording => ({
    blob: new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }),
    mimeType: recorder.mimeType || mimeType || 'audio/webm',
    durationMs: Date.now() - startedAt,
  });

  const session: VoiceRecorderSession = {
    startedAt,
    stop: () => new Promise<VoiceRecording>((resolve, reject) => {
      if (settled) {
        resolve(buildRecording());
        return;
      }
      settled = true;
      clearTimeout(autoTimer);
      recorder.onstop = () => {
        stopTracks();
        resolve(buildRecording());
      };
      recorder.onerror = () => {
        stopTracks();
        reject(new Error('تعذر حفظ التسجيل. أعد المحاولة.'));
      };
      try {
        if (recorder.state !== 'inactive') recorder.stop();
        else { stopTracks(); resolve(buildRecording()); }
      } catch {
        stopTracks();
        reject(new Error('تعذر إيقاف التسجيل. أعد المحاولة.'));
      }
    }),
    cancel: () => {
      if (settled) return;
      settled = true;
      clearTimeout(autoTimer);
      try { if (recorder.state !== 'inactive') recorder.stop(); } catch { /* تجاهل */ }
      stopTracks();
    },
  };

  const autoTimer = setTimeout(() => {
    if (!settled) {
      session.stop().then(recording => onAutoStop?.(recording)).catch(() => { /* تجاهل */ });
    }
  }, VOICE_MAX_DURATION_MS + 250);

  recorder.start(1000);
  return session;
}

/** يحوّل التسجيل إلى Base64 بلا ترويسة data:. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر تجهيز التسجيل للإرسال. أعد المحاولة.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}
