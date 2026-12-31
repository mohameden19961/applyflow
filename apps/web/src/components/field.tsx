import { ChevronDown } from 'lucide-react';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { cx } from '../lib/cx';

const controlClass =
  'w-full rounded-lg border border-line-strong/60 bg-raised px-3 text-ink placeholder:text-ink-3 aria-invalid:border-danger';

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  className?: string | undefined;
}

interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

function Field({
  label,
  hint,
  error,
  className,
  children,
}: FieldProps & { children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-[13px] text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...props
}: FieldProps & Omit<ComponentProps<'input'>, 'className'>) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => (
        <input
          type="text"
          {...props}
          {...control}
          className={cx(controlClass, 'h-9 pointer-coarse:h-11')}
        />
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  rows = 4,
  ...props
}: FieldProps & Omit<ComponentProps<'textarea'>, 'className'>) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => (
        <textarea
          rows={rows}
          {...props}
          {...control}
          className={cx(controlClass, 'resize-y py-2 leading-relaxed')}
        />
      )}
    </Field>
  );
}

interface SelectProps extends Omit<ComponentProps<'select'>, 'children'> {
  options: (readonly [value: string, label: string])[];
}

/** A native select whose text lines up with the inputs around it. */
export function Select({ options, className, ...props }: SelectProps) {
  return (
    <span className={cx('relative inline-flex min-w-0', className)}>
      <select
        {...props}
        className={cx(controlClass, 'h-9 appearance-none truncate pr-9 pointer-coarse:h-11')}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3"
      />
    </span>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  ...props
}: FieldProps & Omit<SelectProps, 'className'>) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => <Select {...props} {...control} />}
    </Field>
  );
}

/** Turns a label map into select options, keeping its order. */
export const toOptions = <T extends string>(labels: Record<T, string>) =>
  Object.entries(labels) as [T, string][];

export function FormError({ children }: { children: string | null }) {
  // The live region has to exist before the message does, or it is not announced.
  return (
    <div role="alert" className="w-full empty:absolute">
      {children && (
        <p className="rounded-lg border border-danger/30 bg-danger-wash px-3 py-2 text-danger">
          {children}
        </p>
      )}
    </div>
  );
}
