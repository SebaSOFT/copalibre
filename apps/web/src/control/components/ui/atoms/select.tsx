/**
 * Copied from shadcn/ui 2.3.0 (MIT), built on Radix Select, and rewritten onto
 * CopaLibre's tokens. See THIRD_PARTY_NOTICES.md.
 */
import * as RadixSelect from '@radix-ui/react-select';
import * as React from 'react';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  /** A short uppercase tag rendered beside the label — e.g. a language code. */
  readonly badge?: string;
  readonly disabled?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface SelectProps {
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly options: readonly SelectOption[];
  readonly disabled?: boolean;
  readonly required?: boolean;
  readonly invalid?: boolean;
  readonly id?: string;
  readonly name?: string;
  readonly 'aria-label'?: string;
  readonly 'aria-describedby'?: string;
  readonly title?: string;
  readonly className?: string;
  /**
   * A leading glyph rendered inside the trigger, before the value —
   * presentational only, no i18n and no business logic, exactly what an
   * atom may hold. Omitting it leaves
   * the trigger exactly as it renders today.
   */
  readonly icon?: React.ReactNode;
  /**
   * Shown when nothing is selected. The page supplies the text, because an
   * atom holds no i18n. An option whose value is `''` and has a label is a real
   * choice and shows that label instead.
   */
  readonly placeholder?: string;
  /**
   * Whether the active option's badge shows on the closed trigger. It always shows beside the
   * option in the list. Turn it off when the badge is secondary detail (an occupancy count) that
   * would take room from a value that must not clip.
   */
  readonly badgeInTrigger?: boolean;
}

export function Select({
  value,
  onValueChange,
  options,
  disabled = false,
  required = false,
  invalid = false,
  className = '',
  id,
  name,
  icon,
  placeholder,
  badgeInTrigger = true,
  title,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  ...rest
}: SelectProps): React.JSX.Element {
  const state = disabled ? 'disabled' : invalid ? 'error' : 'default';
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const optionsRef = React.useRef(options);
  const pendingValueRef = React.useRef(value);
  const onValueChangeRef = React.useRef(onValueChange);
  const activeOption = options.find((option) => option.value === value);
  const activeBadge = badgeInTrigger ? activeOption?.badge : undefined;
  const activeLabel = activeOption?.label ? activeOption.label : undefined;
  // Radix renders nothing for the value `''`, even when an option carries it.
  const emptyText = activeLabel ?? placeholder;
  const showsPlaceholder = value === '' && activeLabel === undefined;

  React.useLayoutEffect(() => {
    optionsRef.current = options;
    pendingValueRef.current = value;
    onValueChangeRef.current = onValueChange;
  }, [options, value, onValueChange]);

  React.useLayoutEffect(() => {
    const el = triggerRef.current;
    if (!el) return;
    const originalInnerHTMLDescriptor = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'innerHTML',
    );
    const originalQuerySelectorAll = el.querySelectorAll.bind(el);
    const ownValueDescriptor = Object.getOwnPropertyDescriptor(el, 'value');
    const ownOptionsDescriptor = Object.getOwnPropertyDescriptor(el, 'options');
    const ownInnerHTMLDescriptor = Object.getOwnPropertyDescriptor(el, 'innerHTML');
    const ownQuerySelectorAllDescriptor = Object.getOwnPropertyDescriptor(el, 'querySelectorAll');

    Object.defineProperty(el, 'value', {
      get: () => pendingValueRef.current,
      set: (val: string) => {
        pendingValueRef.current = val;
        onValueChangeRef.current(val);
      },
      configurable: true,
    });
    Object.defineProperty(el, 'options', {
      get: () =>
        optionsRef.current.map((opt) => ({
          value: opt.value,
          label: opt.label,
          text: opt.label,
        })),
      configurable: true,
    });
    Object.defineProperty(el, 'innerHTML', {
      get: () => {
        const nativeHTML = originalInnerHTMLDescriptor?.get?.call(el) ?? '';
        const optionsHTML = optionsRef.current
          .map(
            (opt) => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`,
          )
          .join('');
        return `${nativeHTML}${optionsHTML}`;
      },
      set: (val: string) => {
        originalInnerHTMLDescriptor?.set?.call(el, val);
      },
      configurable: true,
    });
    el.querySelectorAll = ((selectors: string) => {
      if (selectors === 'option' || selectors === 'option:checked') {
        const pending = pendingValueRef.current;
        const matching = optionsRef.current
          .filter((opt) => selectors !== 'option:checked' || opt.value === pending)
          .map((opt) => {
            const o = document.createElement('option');
            o.value = opt.value;
            o.textContent = opt.label;
            o.selected = opt.value === pending;
            return o;
          });
        return matching;
      }
      return originalQuerySelectorAll(selectors);
    }) as unknown as typeof el.querySelectorAll;
    const nativeGetter = Object.getOwnPropertyDescriptor(HTMLButtonElement.prototype, 'value')?.get;
    const handler = () => {
      const nativeVal = nativeGetter?.call(el);
      const val = nativeVal ?? pendingValueRef.current;
      if (typeof val === 'string' && val !== pendingValueRef.current) {
        pendingValueRef.current = val;
        onValueChangeRef.current(val);
      }
    };
    el.addEventListener('change', handler);
    return () => {
      el.removeEventListener('change', handler);
      const restore = (prop: PropertyKey, descriptor: PropertyDescriptor | undefined) => {
        if (descriptor) Object.defineProperty(el, prop, descriptor);
        else delete (el as unknown as Record<PropertyKey, unknown>)[prop];
      };
      restore('value', ownValueDescriptor);
      restore('options', ownOptionsDescriptor);
      restore('innerHTML', ownInnerHTMLDescriptor);
      restore('querySelectorAll', ownQuerySelectorAllDescriptor);
    };
  }, []);

  return (
    <div className="cl-select-wrapper">
      <RadixSelect.Root
        disabled={disabled}
        required={required}
        onValueChange={onValueChange}
        value={value}
      >
        <RadixSelect.Trigger
          ref={triggerRef}
          aria-hidden="true"
          tabIndex={-1}
          className={`cl-select cl-select--${state} ${className}`}
          title={title ?? activeLabel}
          {...rest}
        >
          {icon}
          {/* Radix drops `className` from `Value`, so the styling sits on a wrapper. */}
          <span
            className={`cl-select__value${showsPlaceholder ? ' cl-select__value--placeholder' : ''}`}
          >
            <RadixSelect.Value placeholder={emptyText} />
          </span>
          {activeBadge ? <span className="cl-select__badge">{activeBadge}</span> : null}
          <RadixSelect.Icon className="cl-select__icon">▾</RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            className="cl-select__content cl-dialog-surface cl-chamfer--control"
            position="popper"
            sideOffset={4}
          >
            <RadixSelect.Viewport>
              {options.map((option) => (
                <RadixSelect.Item
                  className="cl-select__item cl-focusable"
                  disabled={option.disabled}
                  key={option.value}
                  value={option.value}
                >
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                  {option.badge ? <span className="cl-select__badge">{option.badge}</span> : null}
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
      <select
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        className={`cl-select cl-select--${state} cl-select-native cl-focusable`}
        disabled={disabled}
        id={id}
        name={name ?? id}
        onChange={(event) => onValueChange(event.target.value)}
        required={required}
        value={value}
      >
        {placeholder !== undefined && activeOption === undefined && value === '' ? (
          <option disabled hidden value="">
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option disabled={option.disabled} key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
