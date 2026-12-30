import React, { useEffect, useState } from 'react';

interface NumericInputProps {
  value: number;
  onChange: (nextValue: number) => void;
  min?: number;
  allowDecimal?: boolean;
  className?: string;
  placeholder?: string;
  'aria-label'?: string;
}

/**
 * Mobile-friendly numeric input (e.g. grams) that:
 * 1. Selects the entire value on tap/focus so typing immediately replaces "100" without deleting first.
 * 2. Allows clearing the field completely with Backspace without snapping back to 0 or 1 mid-edit.
 * 3. Opens the native numeric keypad on Android/iOS via inputMode="numeric".
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  min = 1,
  allowDecimal = false,
  className = '',
  placeholder,
  'aria-label': ariaLabel
}) => {
  const [draft, setDraft] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    const el = e.currentTarget;
    el.select();
    window.requestAnimationFrame(() => {
      try {
        el.select();
      } catch {
        // ignore selection errors on unsupported elements
      }
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const cleaned = allowDecimal
      ? raw.replace(/[^0-9.,]/g, '')
      : raw.replace(/[^0-9]/g, '');
    setDraft(cleaned);

    if (cleaned === '') return;
    const parsed = Number(cleaned.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      onChange(allowDecimal ? parsed : Math.round(parsed));
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(String(value));
      return;
    }
    const parsed = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < min) {
      const clamped = Math.max(min, value || min);
      onChange(clamped);
      setDraft(String(clamped));
      return;
    }
    const finalVal = allowDecimal ? parsed : Math.round(parsed);
    onChange(finalVal);
    setDraft(String(finalVal));
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      pattern={allowDecimal ? '[0-9]*[.,]?[0-9]*' : '[0-9]*'}
      autoComplete="off"
      value={draft}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
    />
  );
};
