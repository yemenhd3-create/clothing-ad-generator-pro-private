import type { ProductShadowPreset, ProductStudioBackdrop, TemplateBadgeType, TemplateSettings, TemplateSize, TemplateVisualTheme } from '@shared/types';
import { TEMPLATE_THEME_LIST, getTemplateTheme } from '@shared/templateThemes';
import type { MerchantProfile } from '@shared/merchantAssistant';
import { toast } from 'sonner';
import { SAVED_STORES_LIMIT, deleteSavedStore, loadSavedStores, saveSavedStore, type SavedStore } from '@/lib/savedStores';
import { prepareStoreArtwork } from '@/lib/storeArtwork';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  Contrast,
  Database,
  ImagePlus,
  LayoutTemplate,
  MonitorSmartphone,
  Moon,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Store,
  Sun,
  Tag,
  Wrench,
  X,
} from 'lucide-react';
import * as React from 'react';
import { useEffect, useState } from 'react';
import { useOptionalTheme } from '@/contexts/ThemeContext';
import { applyHighContrast, loadHighContrast } from '@/lib/highContrast';
import { DEVICE_DATA_CATEGORIES, clearAllBatchDrafts, clearDynamicTemplateCache, clearRememberedInputs, clearSmartMarketingMemory, formatBytes, getDeviceStorageEstimate, type DeviceDataCategory, type DeviceStorageEstimate } from '@/lib/dataPrivacy';
import ConfirmDestructiveModal from './ConfirmDestructiveModal';
import { PRACTICAL_HEADER_RATIO } from '@/lib/brandArtworkSupport';
import type { LocalToolSetupState } from '@/lib/localRemovalSetup';
import ArtworkPositionEditor from './ArtworkPositionEditor';
import ArtworkCropEditor from './ArtworkCropEditor';

interface UserTemplateSettingsProps {
  settings: TemplateSettings;
  onChange: (settings: TemplateSettings) => void;
  onBack: () => void;
  onAbout: () => void;
  onDeveloper?: () => void;
  profile?: MerchantProfile;
  onProfileChange?: (profile: MerchantProfile) => void;
  onRestoreNormal?: () => void;
  localToolSetup?: LocalToolSetupState;
  onPrepareLocalTools?: () => void;
}

type SettingsSection = 'all' | 'store' | 'appearance' | 'system';
type ToggleKey = 'showProductName' | 'showHeadline' | 'showDiscount' | 'showQuantity' | 'showColors' | 'showFeatures' | 'showPrice' | 'showStoreInfo' | 'showQualityMark';
type SettingsCardKey = 'size' | 'theme' | 'studio' | 'identity' | 'badges' | 'elements' | 'help' | 'display' | 'data';

const toggles: Array<{ key: ToggleKey; title: string; description: string }> = [
  { key: 'showProductName', title: 'اسم المنتج', description: 'يظهر في أعلى القالب.' },
  { key: 'showHeadline', title: 'العنوان القصير', description: 'يظهر أسفل اسم المنتج عند إدخاله.' },
  { key: 'showDiscount', title: 'شارة الخصم', description: 'تظهر فقط إذا أدخلت نسبة خصم.' },
  { key: 'showQuantity', title: 'الكمية', description: 'تظهر في مساحة المعلومات عند إدخالها.' },
  { key: 'showColors', title: 'الألوان', description: 'تظهر في مساحة المعلومات عند إدخالها.' },
  { key: 'showFeatures', title: 'المزايا', description: 'مثل خامة عالية الجودة وقطن ناعم.' },
  { key: 'showPrice', title: 'السعر', description: 'تظهر بطاقة السعر عند إدخاله.' },
  { key: 'showStoreInfo', title: 'اسم المتجر والتواصل', description: 'يظهر الشريط السفلي عند إدخاله.' },
  { key: 'showQualityMark', title: 'علامة الجودة', description: 'رمز التحقق البنفسجي في أعلى القالب.' },
];

const sizeOptions: Array<{ value: TemplateSize; title: string; subtitle: string }> = [
  { value: 'portrait', title: 'منشور عمودي', subtitle: '4:5 · 1080 × 1350' },
  { value: 'square', title: 'منشور مربع', subtitle: '1:1 · 1080 × 1080' },
  { value: 'story', title: 'قصة أو حالة', subtitle: '9:16 · 1080 × 1920' },
  { value: 'whatsapp', title: 'بطاقة واتساب', subtitle: '3:4 · 1080 × 1440' },
  { value: 'landscape', title: 'بانر أفقي', subtitle: '1.91:1 · 1200 × 628' },
];

const badgeOptions: Array<{ value: TemplateBadgeType; title: string; defaultText: string }> = [
  { value: 'none', title: 'بدون', defaultText: '' },
  { value: 'discount', title: 'خصم', defaultText: 'خصم 30%' },
  { value: 'new', title: 'جديد', defaultText: 'جديد' },
  { value: 'offer', title: 'عرض', defaultText: 'عرض خاص' },
  { value: 'price', title: 'سعر', defaultText: 'سعر مميز' },
  { value: 'quality', title: 'جودة', defaultText: 'جودة عالية' },
];

const backdropOptions: Array<{ value: ProductStudioBackdrop; title: string; detail: string }> = [
  { value: 'auto', title: 'تلقائي', detail: 'خلفية النمط المختار' },
  { value: 'soft', title: 'ناعم', detail: 'تدرج محايد' },
  { value: 'warm', title: 'دافئ', detail: 'لون رملي هادئ' },
  { value: 'cool', title: 'بارد', detail: 'لون أزرق خفيف' },
  { value: 'spotlight', title: 'إضاءة', detail: 'تركيز على المنتج' },
];

const shadowOptions: Array<{ value: ProductShadowPreset; title: string }> = [
  { value: 'none', title: 'بدون ظل' },
  { value: 'soft', title: 'ظل ناعم' },
  { value: 'grounded', title: 'ظل ثابت' },
];

const PRESET_CATEGORIES = [
  'نسائي',
  'رجالي',
  'بناتي',
  'ولادي',
  'مواليد وأطفال',
  'شنط',
  'أحذية',
  'عطور وإكسسوارات',
];

function SettingsCard({
  id,
  icon: Icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  id: string;
  icon: React.ComponentType<{ size?: number }>;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="reference-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`settings-card-${id}`}
        className="flex min-h-20 w-full items-center gap-3 p-4 text-right transition hover:bg-primary/[0.025] active:scale-[0.99]"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-foreground">{title}</span>
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">{summary}</span>
        </span>
        {open ? <ChevronDown size={18} className="shrink-0 text-primary" /> : <ChevronLeft size={18} className="shrink-0 text-muted-foreground" />}
      </button>
      {open && <div id={`settings-card-${id}`} className="border-t border-primary/10 bg-secondary/[0.18] p-4">{children}</div>}
    </section>
  );
}

function ToggleRow({ item, active, onToggle }: { item: { key: ToggleKey; title: string; description: string }; active: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center gap-3 rounded-2xl border border-stone-100 bg-white p-3 text-right transition hover:border-primary/20 active:scale-[0.99]"
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
        {active && <Check size={16} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-black text-foreground">{item.title}</span>
        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{item.description}</span>
      </span>
      <span className={`text-xs font-bold ${active ? 'text-primary' : 'text-muted-foreground'}`}>{active ? 'ظاهر' : 'مخفي'}</span>
    </button>
  );
}

export default function UserTemplateSettings({
  settings,
  onChange,
  onBack,
  onAbout,
  onDeveloper,
  profile,
  onProfileChange,
  onRestoreNormal,
  localToolSetup,
  onPrepareLocalTools,
}: UserTemplateSettingsProps) {
  const { theme, setTheme } = useOptionalTheme();
  const [artworkError, setArtworkError] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [openCard, setOpenCard] = useState<SettingsCardKey>('identity');
  const [phoneChecklistVisible, setPhoneChecklistVisible] = useState(false);
  const [pendingArtwork, setPendingArtwork] = useState<{ kind: 'logo' | 'footer'; source: string } | null>(null);
  const [newCatInput, setNewCatInput] = useState('');
  const [showCatInput, setShowCatInput] = useState(false);
  const [highContrast, setHighContrast] = useState(loadHighContrast);
  const [storageEstimate, setStorageEstimate] = useState<DeviceStorageEstimate>(null);
  const [clearingCategory, setClearingCategory] = useState<DeviceDataCategory | null>(null);
  const [clearingPending, setClearingPending] = useState(false);
  const [clearedCategories, setClearedCategories] = useState<Partial<Record<DeviceDataCategory, boolean>>>({});
  useEffect(() => {
    let active = true;
    getDeviceStorageEstimate().then(estimate => { if (active) setStorageEstimate(estimate); });
    return () => { active = false; };
  }, []);

  const confirmClearCategory = async () => {
    if (!clearingCategory) return;
    setClearingPending(true);
    try {
      if (clearingCategory === 'rememberedInputs') clearRememberedInputs();
      else if (clearingCategory === 'smartMemory') clearSmartMarketingMemory();
      else if (clearingCategory === 'dynamicTemplates') clearDynamicTemplateCache();
      else await clearAllBatchDrafts();
      setClearedCategories(current => ({ ...current, [clearingCategory]: true }));
      toast.success(`تم مسح ${DEVICE_DATA_CATEGORIES[clearingCategory].title} من هذا الجهاز.`);
      getDeviceStorageEstimate().then(setStorageEstimate);
    } finally {
      setClearingPending(false);
      setClearingCategory(null);
    }
  };

  const visibleCount = toggles.filter(item => settings[item.key]).length;
  const selectedBadges = settings.badgeTypes?.slice() || (settings.badgeType !== 'none' ? [settings.badgeType] : []);
  const selectedTheme = getTemplateTheme(settings.visualTheme);

  const setCard = (card: SettingsCardKey) => setOpenCard(current => (current === card ? current : card));
  const updateSettings = (next: TemplateSettings) => {
    onChange(next);
    setIsSaved(false);
  };
  const setToggle = (key: ToggleKey) => updateSettings({ ...settings, [key]: !settings[key] });
  const toggleBadge = (type: Exclude<TemplateBadgeType, 'none'>) => {
    const next = selectedBadges.includes(type) ? selectedBadges.filter(value => value !== type) : [...selectedBadges, type].slice(0, 3);
    updateSettings({
      ...settings,
      badgeTypes: next,
      badgeType: next[0] || 'none',
      badgeText: next.length === 1 ? settings.badgeText || badgeOptions.find(option => option.value === next[0])?.defaultText || '' : '',
    });
  };
  const saveSettings = () => {
    onChange({ ...settings });
    setIsSaved(true);
  };

  const selectArtwork = (kind: 'footer' | 'logo', file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      setArtworkError('اختر صورة PNG أو JPG أو WebP لا تتجاوز 8 ميجابايت. ستضبطها داخل المحرر قبل الحفظ.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPendingArtwork({ kind, source: String(reader.result || '') });
      setArtworkError('');
    };
    reader.onerror = () => setArtworkError('تعذر قراءة الصورة. حاول اختيارها مرة أخرى أو استخدم نسخة محفوظة في الهاتف.');
    reader.readAsDataURL(file);
  };

  const saveArtwork = (value: string) => {
    if (!pendingArtwork) return;
    updateSettings(
      pendingArtwork.kind === 'logo'
        ? { ...settings, storeLogoArtwork: value, showStoreLogo: true }
        : { ...settings, footerArtwork: value, showFooterArtwork: true }
    );
    setPendingArtwork(null);
  };

  const [savedStores, setSavedStores] = useState<SavedStore[]>(() => loadSavedStores());
  const [appliedStoreId, setAppliedStoreId] = useState<string | null>(null);
  const updateProfile = (patch: Partial<MerchantProfile>) => {
    if (!profile || !onProfileChange) return;
    onProfileChange({ ...profile, ...patch, onboardingComplete: true, updatedAt: Date.now() });
  };

  const handleSaveStore = async () => {
    if (!profile) return;
    const [storeLogoArtwork, footerArtwork] = await Promise.all([
      settings.storeLogoArtwork ? prepareStoreArtwork(settings.storeLogoArtwork, 'logo') : Promise.resolve(''),
      settings.footerArtwork ? prepareStoreArtwork(settings.footerArtwork, 'footer') : Promise.resolve(''),
    ]);
    const result = saveSavedStore(profile, { storeLogoArtwork, footerArtwork });
    if (!result.store) return;
    setSavedStores(result.stores);
    setAppliedStoreId(result.store.id);
    toast.success(result.created ? 'حفظنا بيانات هذا المتجر مع شعاره وتذييله على هاتفك.' : 'حدّثنا بيانات المتجر المحفوظ مع شعاره وتذييله.');
  };

  const handleApplyStore = (store: SavedStore) => {
    updateProfile({
      storeName: store.storeName,
      storePhone: store.storePhone,
      deliveryPhone: store.deliveryPhone,
      storeLocation: store.storeLocation,
      storeCategory: store.storeCategory,
      storeCategories: store.storeCategories,
      defaultDiscount: store.defaultDiscount,
      defaultColors: store.defaultColors,
    });
    // السجلات المحفوظة قبل دعم الهوية البصرية لا تحمل حقول الشعار والتذييل؛ نترك صور الإعدادات الحالية كما هي لها فقط.
    const artworkPatch: Partial<TemplateSettings> = {};
    if (store.storeLogoArtwork !== undefined) {
      artworkPatch.storeLogoArtwork = store.storeLogoArtwork;
      artworkPatch.showStoreLogo = Boolean(store.storeLogoArtwork);
    }
    if (store.footerArtwork !== undefined) {
      artworkPatch.footerArtwork = store.footerArtwork;
      artworkPatch.showFooterArtwork = Boolean(store.footerArtwork);
    }
    const hasArtwork = Object.keys(artworkPatch).length > 0;
    if (hasArtwork) updateSettings({ ...settings, ...artworkPatch });
    setAppliedStoreId(store.id);
    toast.success(hasArtwork ? `طبّقنا بيانات «${store.storeName}» مع شعاره وتذييله على الإعلان.` : `طبّقنا بيانات «${store.storeName}» على الإعلان.`);
  };

  const handleDeleteStore = (store: SavedStore) => {
    if (!window.confirm(`حذف المتجر المحفوظ «${store.storeName}» من هذا الهاتف؟`)) return;
    setSavedStores(deleteSavedStore(store.id));
    setAppliedStoreId(current => (current === store.id ? null : current));
  };

  const currentCategories = profile?.storeCategories && profile.storeCategories.length > 0
    ? profile.storeCategories
    : ['نسائي', 'بناتي', 'أطفال'];

  const toggleCategory = (cat: string) => {
    const next = currentCategories.includes(cat)
      ? currentCategories.filter(c => c !== cat)
      : [...currentCategories, cat].slice(0, 10);
    updateProfile({
      storeCategories: next,
      storeCategory: next.join('، ').slice(0, 48),
    });
  };

  const addCustomCategory = () => {
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    if (!currentCategories.includes(trimmed)) {
      const next = [...currentCategories, trimmed].slice(0, 10);
      updateProfile({
        storeCategories: next,
        storeCategory: next.join('، ').slice(0, 48),
      });
    }
    setNewCatInput('');
    setShowCatInput(false);
  };

  const shouldShow = (_cardKey: SettingsCardKey) => true;

  return (
    <section className="space-y-4" dir="rtl">
      {/* رأس صفحة الإعدادات مع إحصائيات سريعة */}
      <div className="reference-card p-5 sm:p-7">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          <Settings2 size={15} /> إعدادات المتجر والتطبيق
        </span>
        <h2 className="text-2xl font-black text-foreground">بيانات متجري ووضوح الشاشة</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          بياناتك الأساسية تُحفظ على هذا الجهاز وتدخل تلقائياً في النصوص والقوالب. إعدادات شكل الإعلان (النمط، المقاس، الشارات، عناصر القالب) تجدها بجوار أدواتها في ورقة «تعديل الإعلان» داخل الاستوديو.
        </p>
      </div>

      {/* بطاقة بيانات المركز والهوية */}
      {shouldShow('identity') && (
        <SettingsCard
          id="identity"
          icon={Store}
          title="بيانات المركز والهوية"
          summary={
            profile?.storeName
              ? `${profile.storeName} · تُضاف للنص التسويقي وتوقيع واتساب`
              : settings.storeLogoArtwork || settings.footerArtwork
              ? 'الشعار أو التذييل محفوظان ويمكن تعديلهما'
              : 'أضف بيانات المركز والتواصل والشعار والتذييل'
          }
          open={openCard === 'identity'}
          onToggle={() => setCard('identity')}
        >
          <p className="text-xs leading-5 text-muted-foreground">
            تُحفظ هذه البيانات محلياً على هاتفك؛ يستخدمها النص التسويقي وتوقيع واتساب تلقائياً، والشعار والتذييل يظهران في القالب.
          </p>

          {profile && onProfileChange && (
            <div className="mt-4 space-y-3.5 rounded-2xl bg-white p-3.5 border border-stone-100">
              <h4 className="flex items-center gap-1.5 text-xs font-black text-primary">
                <Store size={15} />
                بيانات المركز والتواصل للواتساب
              </h4>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">اسم المركز أو المتجر</label>
                  <input
                    value={profile.storeName}
                    onChange={event => updateProfile({ storeName: event.target.value.slice(0, 80) })}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-secondary/20 px-3 text-sm text-foreground outline-none focus:border-primary focus:bg-white"
                    placeholder="اسم المركز للنص التسويقي"
                    aria-label="اسم المركز للنص التسويقي"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">العنوان أو المدينة (اختياري)</label>
                  <input
                    value={profile.storeLocation}
                    onChange={event => updateProfile({ storeLocation: event.target.value.slice(0, 80) })}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-secondary/20 px-3 text-sm text-foreground outline-none focus:border-primary focus:bg-white"
                    placeholder="العنوان — اختياري"
                    aria-label="عنوان المركز"
                  />
                </div>
              </div>

              {/* أقسام وتصنيفات المبيعات كأزرار Chips */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-foreground">
                  أقسام وتصنيفات المبيعات المتاحة بالمركز
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_CATEGORIES.map(category => {
                    const isSelected = currentCategories.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                          isSelected
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'border border-stone-200 bg-stone-50 text-foreground hover:bg-stone-100'
                        }`}
                      >
                        {isSelected && <Check size={13} />}
                        {category}
                      </button>
                    );
                  })}

                  {currentCategories
                    .filter(cat => !PRESET_CATEGORIES.includes(cat))
                    .map(customCat => (
                      <button
                        key={customCat}
                        type="button"
                        onClick={() => toggleCategory(customCat)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition active:scale-95"
                      >
                        <Check size={13} />
                        {customCat}
                      </button>
                    ))}

                  {!showCatInput ? (
                    <button
                      type="button"
                      onClick={() => setShowCatInput(true)}
                      className="inline-flex items-center gap-1 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/10"
                    >
                      <Plus size={14} /> إضافة قسم
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCatInput}
                        onChange={e => setNewCatInput(e.target.value)}
                        placeholder="تصنيف جديد"
                        className="h-8 w-28 rounded-xl border border-primary bg-white px-2 text-xs font-medium text-foreground outline-none"
                        autoFocus
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomCategory();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={addCustomCategory}
                        className="rounded-xl bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground"
                      >
                        إضافة
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* هواتف الاستفسار والتوصيل والخصم */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">هاتف الاستفسار العام</label>
                  <input
                    value={profile.storePhone}
                    inputMode="tel"
                    onChange={event => updateProfile({ storePhone: event.target.value.slice(0, 32) })}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-secondary/20 px-3 text-sm text-foreground outline-none focus:border-primary focus:bg-white"
                    placeholder="رقم الهاتف للاستفسار"
                    aria-label="رقم الهاتف للاستفسار"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">هاتف خدمة التوصيل</label>
                  <input
                    value={profile.deliveryPhone || ''}
                    inputMode="tel"
                    onChange={event => updateProfile({ deliveryPhone: event.target.value.slice(0, 32) })}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-secondary/20 px-3 text-sm text-foreground outline-none focus:border-primary focus:bg-white"
                    placeholder="رقم الهاتف للتوصيل"
                    aria-label="رقم الهاتف للتوصيل"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">الخصم الافتراضي %</label>
                  <input
                    value={profile.defaultDiscount || ''}
                    inputMode="decimal"
                    onChange={event => updateProfile({ defaultDiscount: event.target.value.replace(/[^0-9.]/g, '').slice(0, 16) })}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-secondary/20 px-3 text-sm text-foreground outline-none focus:border-primary focus:bg-white"
                    placeholder="الخصم الافتراضي % — اختياري"
                    aria-label="الخصم الافتراضي"
                  />
                </div>
              </div>

              {/* المتاجر المحفوظة للتبديل السريع بين المراكز */}
              <div className="border-t border-stone-100 pt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-foreground">متاجر محفوظة على هذا الهاتف</label>
                  <button
                    type="button"
                    disabled={!profile.storeName.trim()}
                    onClick={handleSaveStore}
                    className="inline-flex items-center gap-1 rounded-xl border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/10 active:scale-95 disabled:opacity-40"
                  >
                    <Plus size={13} /> حفظ هذا المتجر
                  </button>
                </div>
                {savedStores.length === 0 ? (
                  <p className="text-[11px] leading-5 text-muted-foreground">
                    احفظ بيانات كل مركز تعمل له هنا مع شعاره وتذييله، ثم بدّل بينها بضغطة واحدة (حتى {SAVED_STORES_LIMIT} متاجر).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {savedStores.map(store => (
                      <div
                        key={store.id}
                        className={`inline-flex items-center gap-0.5 rounded-xl border py-1 pe-1 ps-2.5 text-xs font-bold transition ${
                          appliedStoreId === store.id
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-stone-200 bg-stone-50 text-foreground'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyStore(store)}
                          className="inline-flex items-center gap-1.5 transition active:scale-95"
                          aria-label={`تطبيق بيانات ${store.storeName}`}
                        >
                          {appliedStoreId === store.id && <Check size={13} />}
                          {store.storeLogoArtwork ? (
                            <img src={store.storeLogoArtwork} alt="" className="h-5 w-5 rounded-full border border-white bg-white object-cover shadow-sm" />
                          ) : null}
                          {store.storeName}
                          {store.storeLocation ? <span className="text-[10px] font-medium text-muted-foreground">· {store.storeLocation}</span> : null}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStore(store)}
                          className="rounded-full p-1 text-muted-foreground transition hover:text-red-600 active:scale-95"
                          aria-label={`حذف ${store.storeName} من المحفوظة`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="cursor-pointer rounded-2xl border border-primary/10 bg-white p-3 text-sm font-black text-primary transition hover:bg-primary/5 active:scale-[.99]">
              <span className="flex items-center gap-2"><ImagePlus size={17} />اختيار شعار المتجر</span>
              <span className="mt-1 block text-[11px] font-medium text-muted-foreground">أي نسبة مناسبة؛ اضبط القص والاحتواء قبل الحفظ.</span>
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => selectArtwork('logo', event.target.files?.[0])} />
            </label>
            <label className="cursor-pointer rounded-2xl border border-primary/10 bg-white p-3 text-sm font-black text-primary transition hover:bg-primary/5 active:scale-[.99]">
              <span className="flex items-center gap-2"><LayoutTemplate size={17} />اختيار تذييل المتجر</span>
              <span className="mt-1 block text-[11px] font-medium text-muted-foreground">أي نسبة مناسبة؛ اضبطه إلى 2688 × 494 قبل الحفظ.</span>
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => selectArtwork('footer', event.target.files?.[0])} />
            </label>
          </div>

          {(settings.storeLogoArtwork || settings.footerArtwork) && (
            <div className="mt-4 rounded-xl bg-white p-3">
              <p className="mb-2 text-xs font-black text-foreground">معاينة هوية المتجر</p>
              <div className="flex flex-wrap items-center gap-3">
                {settings.storeLogoArtwork && (
                  <div className="text-center">
                    <img src={settings.storeLogoArtwork} alt="معاينة شعار المتجر" className="mx-auto h-12 w-12 rounded-full border-2 border-white bg-white object-cover shadow-sm" />
                    <button type="button" className="mt-1 text-[11px] font-bold text-red-700" onClick={() => updateSettings({ ...settings, storeLogoArtwork: '', showStoreLogo: false })}>حذف الشعار</button>
                  </div>
                )}
                {settings.footerArtwork && (
                  <div className="w-full">
                    <img src={settings.footerArtwork} alt="معاينة تذييل المتجر الكامل" className="h-auto w-full rounded-lg bg-white object-contain" />
                    <button type="button" className="mt-1 text-[11px] font-bold text-red-700" onClick={() => updateSettings({ ...settings, footerArtwork: '', showFooterArtwork: false })}>حذف تذييل المتجر</button>
                  </div>
                )}
              </div>
            </div>
          )}

          <ArtworkPositionEditor settings={settings} onChange={updateSettings} />
          {artworkError && <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-bold leading-5 text-red-800">{artworkError}</p>}
        </SettingsCard>
      )}

      {/* بطاقة المقاس ومنصة النشر */}
      {shouldShow('display') && (
        <SettingsCard
          id="display"
          icon={Contrast}
          title="شاشة أوضح"
          summary={highContrast ? 'التباين المرتفع مفعّل' : 'تباين عادي'}
          open={openCard === 'display'}
          onToggle={() => setCard('display')}
        >
          <p className="mb-3 text-xs leading-5 text-muted-foreground">وضع التباين المرتفع يجعل النصوص الخافتة والحدود أغمق وأوضح، ويناسب الشاشات الضعيفة أو الاستخدام تحت الشمس. يُحفظ على هذا الجهاز فقط ولا يغيّر تصميم إعلاناتك.</p>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-white p-3">
            <span className="text-xs font-black text-foreground">التباين المرتفع</span>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              onClick={() => { const next = !highContrast; applyHighContrast(next); setHighContrast(next); toast.success(next ? 'فُعّل التباين المرتفع.' : 'عاد التباين إلى الوضع العادي.'); }}
              className={`shrink-0 rounded-xl px-4 py-3 text-sm font-black transition active:scale-95 ${highContrast ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary'}`}
            >
              {highContrast ? 'مفعّل' : 'متوقف'}
            </button>
          </div>
        </SettingsCard>
      )}

      {/* بطاقة استديو المنتج */}
      {shouldShow('data') && (
        <SettingsCard
          id="data"
          icon={Database}
          title="بيانات الجهاز والمسح"
          summary="مساحة التخزين ومسح البيانات المحفوظة على هذا الجهاز"
          open={openCard === 'data'}
          onToggle={() => setCard('data')}
        >
          <p className="mb-3 text-xs leading-5 text-muted-foreground">كل بيانات التطبيق محفوظة على جهازك فقط. يمكنك مسح أي فئة من هنا بعد تأكيدك، ولن يُحذف شيء تلقائياً.</p>
          {storageEstimate && storageEstimate.usageBytes !== null && (
            <div className="mb-3 rounded-2xl border border-primary/10 bg-white p-3 text-xs font-bold text-muted-foreground">
              المساحة المستخدمة على هذا الجهاز: <span className="font-black text-primary">{formatBytes(storageEstimate.usageBytes)}</span>
              {storageEstimate.quotaBytes !== null && <span> من {formatBytes(storageEstimate.quotaBytes)}</span>}
            </div>
          )}
          <div className="space-y-2">
            {(Object.keys(DEVICE_DATA_CATEGORIES) as DeviceDataCategory[]).map(category => (
              <div key={category} className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-white p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-foreground">{DEVICE_DATA_CATEGORIES[category].title}</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{DEVICE_DATA_CATEGORIES[category].description}</p>
                </div>
                <button
                  type="button"
                  disabled={clearedCategories[category]}
                  onClick={() => setClearingCategory(category)}
                  className="shrink-0 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black text-red-700 transition active:scale-95 disabled:opacity-40"
                >
                  {clearedCategories[category] ? 'تم المسح' : 'مسح'}
                </button>
              </div>
            ))}
          </div>
        </SettingsCard>
      )}

      {/* بطاقة المساعدة والتطبيق */}
      {shouldShow('help') && (
        <SettingsCard
          id="help"
          icon={CircleHelp}
          title="المساعدة والتطبيق"
          summary="دليل الاستخدام، معلومات المشروع، ولوحة المطور المحمية"
          open={openCard === 'help'}
          onToggle={() => setCard('help')}
        >
          {localToolSetup && (
            <div className="rounded-2xl border border-primary/15 bg-white p-3">
              <div className="flex items-center gap-3">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${localToolSetup.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-primary/10 text-primary'}`}>
                  {localToolSetup.status === 'ready' ? <CheckCircle2 size={18} /> : <Wrench size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-primary">أدوات إزالة الخلفية</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{localToolSetup.status === 'ready' ? 'جاهزة داخل التطبيق للعمل المحلي.' : localToolSetup.label}</p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${localToolSetup.progress}%` }} />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-muted-foreground">نموذج محلي بحجم تقريبي 4.4MB</span>
                <button
                  type="button"
                  disabled={!onPrepareLocalTools || localToolSetup.status === 'preparing'}
                  onClick={onPrepareLocalTools}
                  className="rounded-xl border border-primary/20 bg-white px-3 py-2 text-xs font-black text-primary disabled:opacity-50"
                >
                  {localToolSetup.status === 'preparing' ? 'جارٍ التجهيز…' : 'إعادة التحميل'}
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setTheme?.(theme === 'dark' ? 'light' : 'dark')}
            className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-primary/15 bg-white px-4 py-3 text-right text-sm font-black text-primary transition active:scale-[0.99]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</span>
            {theme === 'dark' ? 'العودة للوضع الفاتح' : 'تفعيل الوضع الليلي'}
            <span style={{ marginRight: 'auto' }} className="text-[11px] text-muted-foreground">محفوظ على هذا الهاتف</span>
          </button>
          {onRestoreNormal && (
            <button
              type="button"
              onClick={onRestoreNormal}
              className="mt-3 flex min-h-12 w-full items-center gap-2 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-right text-sm font-black text-primary transition active:scale-[0.99]"
            >
              <RotateCcw size={18} />
              استعادة الوضع الطبيعي
              <span style={{ marginRight: 'auto' }} className="text-[11px] font-medium text-muted-foreground">لا يحذف الصور أو الحساب أو المفاتيح</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAbout}
            className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-primary/15 bg-white px-4 py-3 text-right text-sm font-black text-primary transition active:scale-[0.99]"
          >
            <Sparkles size={18} />
            حول التطبيق وبيانات المطور
          </button>
          {onDeveloper && (
            <button
              type="button"
              onClick={onDeveloper}
              className="mt-3 flex min-h-12 w-full items-center gap-2 rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3 text-right text-sm font-black text-primary transition active:scale-[0.99]"
            >
              <Wrench size={18} />
              فتح لوحة المطور المحمية
            </button>
          )}
          <button
            type="button"
            onClick={() => setPhoneChecklistVisible(value => !value)}
            className="mt-3 flex min-h-12 w-full items-center gap-2 rounded-2xl border border-primary/15 bg-white px-4 py-3 text-right text-sm font-black text-primary transition active:scale-[0.99]"
          >
            <MonitorSmartphone size={18} />
            اختبار الهاتف السريع
          </button>
          {phoneChecklistVisible && (
            <div className="mt-3 rounded-2xl border border-primary/10 bg-white p-3">
              <p className="text-sm font-black text-primary">جرّب هذه الخطوات الست فقط</p>
              <ol className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground">
                <li>١. ارفع صورة من المعرض أو الكاميرا.</li>
                <li>٢. تأكد أن القالب والأدوات لا تحتاج تمرير الصفحة.</li>
                <li>٣. جرّب 2D أصلي ثم 2.5D مرتفع ثم منصة.</li>
                <li>٤. اسحب شريط المقاسات واختر نسبة أخرى.</li>
                <li>٥. أضف عنواناً وحرّكه ثم انقر خارج اللوحة.</li>
                <li>٦. جرّب تنزيل، الصورة فقط، ثم واتساب.</li>
              </ol>
            </div>
          )}
        </SettingsCard>
      )}

      {/* زر الحفظ وزر العودة الدائمين */}
      <button
        type="button"
        onClick={saveSettings}
        className={`inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-black shadow-lg transition active:scale-[0.98] ${
          isSaved ? 'bg-emerald-600 text-white shadow-emerald-200' : 'bg-primary text-primary-foreground shadow-primary/20'
        }`}
      >
        <CheckCircle2 size={19} />
        {isSaved ? 'تم حفظ الإعدادات على هذا الهاتف' : 'حفظ الإعدادات'}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-secondary px-4 text-sm font-black text-primary transition active:scale-[0.98]"
      >
        <ArrowRight size={18} />
        العودة إلى الإنشاء
      </button>

      {pendingArtwork && (
        <ArtworkCropEditor kind={pendingArtwork.kind} source={pendingArtwork.source} onSave={saveArtwork} onCancel={() => setPendingArtwork(null)} />
      )}

      <ConfirmDestructiveModal
        isOpen={clearingCategory !== null}
        title={clearingCategory ? `مسح ${DEVICE_DATA_CATEGORIES[clearingCategory].title}` : ''}
        description={clearingCategory ? `سيُحذف ما يلي من هذا الجهاز نهائياً: ${DEVICE_DATA_CATEGORIES[clearingCategory].description} لا يمكن التراجع بعد المسح.` : ''}
        confirmLabel="نعم، امسح"
        pending={clearingPending}
        onConfirm={confirmClearCategory}
        onClose={() => setClearingCategory(null)}
      />
    </section>
  );
}
