import {
  changePasswordSchema,
  deleteAccountSchema,
  PASSWORD_MIN_LENGTH,
  updateProfileSchema,
  type User,
} from '@applyflow/shared';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useShell } from '../components/app-shell';
import { Button } from '../components/button';
import { Dialog, DialogBody, DialogFooter } from '../components/dialog';
import { FormError, TextField } from '../components/field';
import { Page } from '../components/page';
import { toast } from '../components/toast';
import { api, errorMessage } from '../lib/api';
import { useForm } from '../lib/form';
import { endSession, startSession, useWrite } from '../lib/queries';
import { setTheme, useTheme, type ThemeChoice } from '../lib/theme';

export function SettingsPage() {
  const { user } = useShell();
  const [isDeleting, setIsDeleting] = useState(false);

  async function signOut(path: '/auth/logout' | '/auth/logout-all') {
    try {
      await api(path, { method: 'POST' });
      await endSession();
    } catch (error) {
      toast(errorMessage(error), { isError: true });
    }
  }

  return (
    <Page title="Settings">
      <div className="max-w-3xl divide-y divide-line">
        <Row title="Profile" description={`Signed in as ${user.email}`}>
          <ProfileForm user={user} />
        </Row>
        <Row title="Appearance" description="Saved on this device">
          <ThemePicker />
        </Row>
        <Row title="Password" description="Changing it signs you out on every other device">
          <PasswordForm email={user.email} />
        </Row>
        <Row title="Sessions" description="Useful if you signed in on a shared computer">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => signOut('/auth/logout')}>Sign out</Button>
            <Button onClick={() => signOut('/auth/logout-all')}>Sign out on all devices</Button>
          </div>
        </Row>
        <Row
          title="Delete account"
          description="Removes your account and everything in it, permanently"
        >
          <Button variant="danger" onClick={() => setIsDeleting(true)}>
            Delete account
          </Button>
        </Row>
      </div>
      {isDeleting && <DeleteAccountDialog onClose={() => setIsDeleting(false)} />}
    </Page>
  );
}

const Row = (props: { title: string; description: string; children: ReactNode }) => (
  <section className="grid gap-4 py-7 first:pt-0 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-10">
    <div>
      <h2 className="font-semibold">{props.title}</h2>
      <p className="mt-1 text-[13px] break-words text-ink-3">{props.description}</p>
    </div>
    <div className="max-w-sm">{props.children}</div>
  </section>
);

function ProfileForm({ user }: { user: User }) {
  const save = useWrite((body: unknown) =>
    api<{ user: User }>('/auth/me', { method: 'PATCH', body }),
  );
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: updateProfileSchema,
    submit: async (body) => {
      startSession((await save.mutateAsync(body)).user);
      toast('Name saved');
    },
  });
  return (
    <form {...formProps} className="flex flex-col items-start gap-3">
      <TextField
        label="Name"
        name="name"
        autoComplete="name"
        defaultValue={user.name}
        error={errors.name}
        className="w-full"
      />
      <FormError>{formError}</FormError>
      <Button type="submit" disabled={isSubmitting}>
        Save name
      </Button>
    </form>
  );
}

const THEMES: { value: ThemeChoice; label: string; Icon: LucideIcon }[] = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

function ThemePicker() {
  const theme = useTheme();
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-lg border border-line">
        {THEMES.map(({ value, label, Icon }) => (
          <label
            key={value}
            className="flex h-10 cursor-pointer items-center justify-center gap-2 font-medium text-ink-2 hover:bg-hover has-checked:bg-ink/8 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-accent pointer-coarse:h-11"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="sr-only"
            />
            <Icon size={15} aria-hidden />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PasswordForm({ email }: { email: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const save = useWrite((body: unknown) => api('/auth/password', { method: 'POST', body }));
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: changePasswordSchema,
    submit: async (body) => {
      await save.mutateAsync(body);
      formRef.current?.reset();
      toast('Password changed');
    },
  });
  return (
    <form ref={formRef} {...formProps} className="flex flex-col items-start gap-3">
      {/* Tells password managers which account the new password belongs to. */}
      <input type="hidden" name="username" autoComplete="username" value={email} />
      <TextField
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword}
        className="w-full"
      />
      <TextField
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
        error={errors.newPassword}
        className="w-full"
      />
      <FormError>{formError}</FormError>
      <Button type="submit" disabled={isSubmitting}>
        Change password
      </Button>
    </form>
  );
}

function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const remove = useWrite((body: unknown) => api('/auth/me', { method: 'DELETE', body }));
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: deleteAccountSchema,
    submit: async (body) => {
      await remove.mutateAsync(body);
      await endSession();
      toast('Your account was deleted');
    },
  });
  return (
    <Dialog title="Delete your account?" onClose={onClose}>
      <form {...formProps} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <p className="leading-relaxed text-ink-2">
            Your applications, interviews, companies and notes are deleted right away and cannot be
            recovered.
          </p>
          <TextField
            label="Enter your password to confirm"
            name="password"
            type="password"
            autoComplete="current-password"
            error={errors.password}
          />
          <FormError>{formError}</FormError>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>Keep account</Button>
          <Button type="submit" variant="danger" disabled={isSubmitting}>
            Delete account
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
