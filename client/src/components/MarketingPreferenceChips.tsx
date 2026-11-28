import React from 'react';

/**
 * شرائح اختيار سريعة بنقرة واحدة لخيارات النص التسويقي
 * (الأسلوب/النبرة، الطول، الحملة، التنسيق).
 */
export default function MarketingPreferenceChips<K extends string>({ label, options, value, disabled, onChange }: { label: string; options: ReadonlyArray<readonly [K, string]>; value: K; disabled?: boolean; onChange: (value: K) => void }) {
  const activeLabel = options.find(([id]) => id === value)?.[1] || '';
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-muted-foreground">{label}:</span>
        <span className="font-black text-primary">{activeLabel}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([id, optionLabel]) => {
          const active = value === id;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(id)}
              className={`min-h-8 rounded-xl px-2.5 py-1 text-xs font-bold transition active:scale-95 ${
                active
                  ? 'bg-primary text-primary-foreground shadow-sm ring-1 ring-primary'
                  : 'bg-secondary/60 text-foreground ring-1 ring-stone-200/90 hover:bg-secondary'
              }`}
            >
              {optionLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
