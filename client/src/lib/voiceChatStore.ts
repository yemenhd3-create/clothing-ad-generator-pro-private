// حفظ بطاقات محادثة «إعلان بالصوت» على الجهاز في IndexedDB (لا تغادر الهاتف).
// يتسع لصور JPEG المضغوطة والتسجيلات الصوتية بعكس localStorage المحدود.

import { capVoiceChatItems, type VoiceChatItem } from '@shared/voiceChat';

const DATABASE_NAME = 'clothing-voice-chat-v1';
const DATABASE_VERSION = 1;
const ITEM_STORE = 'items';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(ITEM_STORE)) database.createObjectStore(ITEM_STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function runTransaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const database = await openDatabase();
  if (!database) return null;
  return new Promise(resolve => {
    const transaction = database.transaction(ITEM_STORE, mode);
    const request = action(transaction.objectStore(ITEM_STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => database.close();
  });
}

/** يحفظ البطاقة (إنشاء أو تحديث حالة). */
export async function saveVoiceChatItem(item: VoiceChatItem): Promise<void> {
  await runTransaction('readwrite', store => store.put(item));
}

/** يحمل كل البطاقات مرتبة من الأقدم للأحدث، مع إسقاط ما يزيد عن السقف. */
export async function loadVoiceChatItems(): Promise<VoiceChatItem[]> {
  const all = ((await runTransaction<VoiceChatItem[]>('readonly', store => store.getAll())) || [])
    .sort((a, b) => a.createdAt - b.createdAt);
  const capped = capVoiceChatItems(all);
  // إن أسقط السقف بطاقات قديمة، احذفها من القاعدة أيضًا حتى لا تتراكم.
  if (capped.length < all.length) {
    const kept = new Set(capped.map(item => item.id));
    for (const item of all) {
      if (!kept.has(item.id)) await deleteVoiceChatItem(item.id);
    }
  }
  return capped;
}

export async function deleteVoiceChatItem(id: string): Promise<void> {
  await runTransaction('readwrite', store => store.delete(id));
}

/** يمسح المحادثة كلها (زر المسح في الأعلى، بعد تأكيده). */
export async function clearVoiceChatItems(): Promise<void> {
  await runTransaction('readwrite', store => store.clear());
}

const MAX_IMAGE_EDGE = 1280;

/** يضغط صورة القطعة إلى JPEG بحد أقصى 1280 بكسل للضلع الأطول حتى تبقى الذاكرة خفيفة. */
export async function compressVoiceChatImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذرت قراءة الصورة. جرّب صورة أخرى.'));
    reader.readAsDataURL(file);
  });
  if (typeof document === 'undefined') return dataUrl;
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('تعذرت قراءة الصورة. جرّب صورة أخرى.'));
      img.src = dataUrl;
    });
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(image.width, image.height));
    if (scale >= 1 && file.type === 'image/jpeg') return dataUrl;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return dataUrl;
  }
}

/** يحوّل تسجيل الصوت إلى Data URL ليُحفظ مع البطاقة ويُعاد تفريغه بعد انقطاع الاتصال. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذر تجهيز التسجيل. سجّل من جديد.'));
    reader.readAsDataURL(blob);
  });
}
