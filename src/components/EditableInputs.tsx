import React, { useEffect, useState } from 'react';

interface EditableNumberInputProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  allowFloat?: boolean;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  onCommit: (val: number) => void;
}

/**
 * Numeric input that allows clearing the field completely without auto-refilling,
 * and applies + blurs on Enter. Restores previous value on Escape or invalid blur.
 */
export const EditableNumberInput: React.FC<EditableNumberInputProps> = ({
  value,
  min,
  max,
  step = 1,
  allowFloat = false,
  className = 'input input-num',
  style,
  placeholder,
  onCommit,
}) => {
  const formatVal = (v: number) => (allowFloat ? String(Number(v.toFixed(2))) : String(Math.round(v)));
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(formatVal(value));

  useEffect(() => {
    if (!focused) {
      setDraft(formatVal(value));
    }
  }, [value, focused]);

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') {
      setDraft(formatVal(value));
      return;
    }
    let parsed = allowFloat ? parseFloat(trimmed) : parseInt(trimmed, 10);
    if (Number.isNaN(parsed)) {
      setDraft(formatVal(value));
      return;
    }
    if (min !== undefined) parsed = Math.max(min, parsed);
    if (max !== undefined) parsed = Math.min(max, parsed);
    setDraft(formatVal(parsed));
    onCommit(parsed);
  };

  return (
    <input
      type="text"
      inputMode={allowFloat ? 'decimal' : 'numeric'}
      className={className}
      style={style}
      value={draft}
      placeholder={placeholder}
      onFocus={() => {
        setFocused(true);
        setDraft(formatVal(value));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        // Allow empty, minus, digits, and optional decimal without forcing a value
        const regex = allowFloat ? /^-?\d*\.?\d*$/ : /^-?\d*$/;
        if (regex.test(raw)) {
          setDraft(raw);
        }
      }}
      onBlur={() => {
        setFocused(false);
        commitDraft();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commitDraft();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setDraft(formatVal(value));
          e.currentTarget.blur();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const cur = allowFloat ? parseFloat(draft) : parseInt(draft, 10);
          const base = Number.isNaN(cur) ? value : cur;
          let next = base + (e.key === 'ArrowUp' ? step : -step);
          if (min !== undefined) next = Math.max(min, next);
          if (max !== undefined) next = Math.min(max, next);
          setDraft(formatVal(next));
          onCommit(next);
        }
      }}
    />
  );
};

interface EditableTextInputProps {
  value: string;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  autoFocus?: boolean;
  allowEmpty?: boolean;
  onCommit: (val: string) => void;
  onCancel?: () => void;
}

/**
 * Text input that allows clearing freely and commits + blurs on Enter.
 */
export const EditableTextInput: React.FC<EditableTextInputProps> = ({
  value,
  className = 'input',
  style,
  placeholder,
  autoFocus = false,
  allowEmpty = false,
  onCommit,
  onCancel,
}) => {
  const [focused, setFocused] = useState(autoFocus);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!focused) {
      setDraft(value);
    }
  }, [value, focused]);

  const commit = () => {
    const trimmed = draft.trim();
    if (!allowEmpty && trimmed === '') {
      setDraft(value);
      return;
    }
    onCommit(allowEmpty ? draft : trimmed);
  };

  return (
    <input
      type="text"
      autoFocus={autoFocus}
      className={className}
      style={style}
      value={draft}
      placeholder={placeholder}
      onFocus={() => {
        setFocused(true);
        setDraft(value);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        commit();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setDraft(value);
          onCancel?.();
          e.currentTarget.blur();
        }
      }}
    />
  );
};
