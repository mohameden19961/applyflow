import { z } from 'zod';
import { requiredText } from './fields';

const email = z
  .string({ error: 'Enter your email address.' })
  .trim()
  .toLowerCase()
  .max(254, 'That email address is too long.')
  .pipe(z.email('Enter a valid email address.'));

export const PASSWORD_MIN_LENGTH = 10;

// The upper bound limits how much work a single request can ask Argon2 to do.
const newPassword = z
  .string({ error: 'Enter a password.' })
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(128, 'Use 128 characters or fewer.');

const existingPassword = z
  .string({ error: 'Enter your password.' })
  .min(1, 'Enter your password.')
  .max(128, 'That password is not correct.');

export const registerSchema = z.object({
  name: requiredText('your name', 80),
  email,
  password: newPassword,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email, password: existingPassword });
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({ name: requiredText('your name', 80) });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: existingPassword,
  newPassword,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const deleteAccountSchema = z.object({ password: existingPassword });
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}
