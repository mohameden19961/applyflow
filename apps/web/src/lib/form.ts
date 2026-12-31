import { useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { ApiError, errorMessage } from './api';

export type FormValues = Record<string, string>;

interface Options<S extends z.ZodType> {
  /** The same schema the API uses, so both sides agree on what is valid. */
  schema: S;
  /** Converts text inputs to the types the schema expects. */
  prepare?: (values: FormValues) => unknown;
  submit: (data: z.output<S>) => Promise<unknown>;
}

export function useForm<S extends z.ZodType>({ schema, prepare, submit }: Options<S>) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function showErrors(form: HTMLFormElement, next: Record<string, string>) {
    setErrors(next);
    const first = [...form.elements].find(
      (element) => element instanceof HTMLElement && (element.getAttribute('name') ?? '') in next,
    );
    if (first instanceof HTMLElement) first.focus();
    // A message without a matching input would otherwise go unseen.
    const names = new Set([...form.elements].map((element) => element.getAttribute('name')));
    const orphan = Object.entries(next).find(([name]) => !names.has(name));
    setFormError(orphan?.[1] ?? null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const form = event.currentTarget;
    const values: FormValues = {};
    for (const [name, value] of new FormData(form)) {
      if (typeof value === 'string') values[name] = value;
    }

    const result = schema.safeParse(prepare ? prepare(values) : values);
    if (!result.success) {
      const next: Record<string, string> = {};
      for (const issue of result.error.issues) next[issue.path.join('.')] ??= issue.message;
      showErrors(form, next);
      return;
    }

    setErrors({});
    setFormError(null);
    setIsSubmitting(true);
    try {
      await submit(result.data);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        showErrors(form, error.fields);
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return { errors, formError, isSubmitting, formProps: { onSubmit, noValidate: true } };
}

/** An empty input means "no value", not zero. */
export const toNumber = (value: string | undefined) =>
  value === undefined || value.trim() === '' ? null : Number(value);
