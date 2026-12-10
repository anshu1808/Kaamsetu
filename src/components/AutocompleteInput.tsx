import { useEffect, useMemo, useRef, useState } from 'react';
import { History } from 'lucide-react';
import { CachedFieldKey, getFieldHistory, saveFieldHistory } from '../utils/inputHistory';

interface AutocompleteInputProps {
  historyKey: CachedFieldKey;
  value: string;
  onChange: (nextVal: string) => void;
  recentLabel: string;
  extraSuggestions?: string[];
  type?: 'text' | 'tel';
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  placeholder?: string;
  className?: string;
  saveOnBlur?: boolean;
}

export function AutocompleteInput({
  historyKey,
  value,
  onChange,
  recentLabel,
  extraSuggestions = [],
  type = 'text',
  required = false,
  minLength,
  maxLength,
  placeholder,
  className = '',
  saveOnBlur = true,
}: AutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const [cachedItems, setCachedItems] = useState<string[]>(() => getFieldHistory(historyKey));
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const refreshCache = () => {
    setCachedItems(getFieldHistory(historyKey));
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const suggestions = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<{ text: string; fromHistory: boolean }> = [];

    for (const item of cachedItems) {
      const key = item.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combined.push({ text: item.trim(), fromHistory: true });
    }
    for (const item of extraSuggestions) {
      const key = item.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combined.push({ text: item.trim(), fromHistory: false });
    }

    const q = value.trim().toLowerCase();
    const filtered = q
      ? combined.filter(
          (entry) =>
            entry.text.toLowerCase().includes(q) && entry.text.toLowerCase() !== q
        )
      : combined;

    return filtered.slice(0, 7);
  }, [cachedItems, extraSuggestions, value]);

  return (
    <div ref={wrapperRef} className="relative">
      <input
        type={type}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        value={value}
        onFocus={() => {
          refreshCache();
          setOpen(true);
        }}
        onBlur={() => {
          if (saveOnBlur && value.trim().length >= 2) {
            saveFieldHistory(historyKey, value.trim());
          }
          setTimeout(() => setOpen(false), 120);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        className={className}
      />

      {open && suggestions.length > 0 && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-56 overflow-y-auto"
        >
          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
            <History className="w-3 h-3 text-teal-700" />
            <span>{recentLabel}</span>
          </div>
          {suggestions.map((item) => (
            <button
              key={item.text}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item.text);
                saveFieldHistory(historyKey, item.text);
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2.5 text-xs text-slate-800 hover:bg-teal-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 transition-colors"
            >
              <span className="truncate font-medium">{item.text}</span>
              {item.fromHistory && (
                <span className="text-[10px] text-teal-700 font-semibold shrink-0">
                  Saved
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
