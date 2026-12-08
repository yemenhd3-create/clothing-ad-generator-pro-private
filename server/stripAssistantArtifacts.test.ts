import { describe, expect, it } from 'vitest';
import { stripAssistantArtifacts } from '@shared/marketingText';

const AD = [
  '🔥 *عرض لا يفوت: فستان بناتي جميل جدا*',
  '━━━━━━━━━━',
  '*ب 5000 ريال فقط*',
  '⏳ الألوان محدودة، اطلبي الآن قبل ما يخلص لونك',
].join('\n');

describe('stripAssistantArtifacts', () => {
  it('يزيل مقدمة المساعد وخاتمته ويبقي الإعلان وحده', () => {
    const raw = `إليك النص التسويقي الجاهز للنشر:\n${AD}\nتمت إضافة طلبك وهو جاهز الآن للتنفيذ`;
    expect(stripAssistantArtifacts(raw)).toBe(AD);
  });

  it('يزيل عروض المتابعة والأسئلة الموجهة للبائع', () => {
    const raw = `${AD}\nهل تريد تعديل الأسلوب؟\nيمكنك نسخ النص مباشرة`;
    expect(stripAssistantArtifacts(raw)).toBe(AD);
  });

  it('يبقي الجملة الإعلانية التي تبدأ بـ«تم» بلا مفردات تنفيذ', () => {
    const line = 'تم وصول تشكيلة جديدة من الفساتين';
    expect(stripAssistantArtifacts(`${AD}\n${line}`)).toContain(line);
  });

  it('يزيل أسطر المساعد التي تبدأ بـ«تمت» مع مفردات تنفيذ أينما وقعت', () => {
    const raw = `${AD}\nتمت معالجة طلبك بنجاح`;
    expect(stripAssistantArtifacts(raw)).toBe(AD);
  });

  it('يبقي فاصل ━ وأسطر الحث المعتمدة ويزيل فواصل Markdown', () => {
    const raw = `---\n${AD}\n***`;
    const out = stripAssistantArtifacts(raw);
    expect(out).toContain('━━━━━━━━━━');
    expect(out).toContain('اطلبي الآن');
    expect(out).not.toContain('---');
    expect(out).not.toContain('***');
  });

  it('يزيل أغلفة الكود والباك تيك أينما وردت', () => {
    const raw = '```\n' + AD + '\n```';
    const out = stripAssistantArtifacts(raw);
    expect(out).toBe(AD);
    expect(out).not.toContain('`');
  });

  it('يزيل محارف التحكم والاستبدال وعلامات الاتجاه غير المرئية', () => {
    const raw = '🔥 *عرض*\u202F\r؜‎ *ب 5000 ريال*';
    expect(stripAssistantArtifacts(raw)).toBe('🔥 *عرض*\n*ب 5000 ريال*');
  });

  it('يحول تسلسلات \\n الحرفية إلى أسطر حقيقية', () => {
    const out = stripAssistantArtifacts('🔥 *عرض*\\n*ب 5000 ريال*');
    expect(out).toBe('🔥 *عرض*\n*ب 5000 ريال*');
  });

  it('يصلح الترميز المكسور (mojibake) عندما لا يوجد عربي سليم', () => {
    const broken = Buffer.from('*ب 5000 ريال فقط*', 'utf8').toString('latin1');
    expect(stripAssistantArtifacts(broken)).toBe('*ب 5000 ريال فقط*');
  });

  it('لا يمس النص العربي السليم حتى مع وجود محارف لاتينية', () => {
    const text = '🔥 عرض Cafe خاص';
    expect(stripAssistantArtifacts(text)).toBe(text);
  });
});
