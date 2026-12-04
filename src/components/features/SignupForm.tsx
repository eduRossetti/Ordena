'use client';

import { Button, Link, Stack, Text } from '@primer/react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import FormField from '@/components/ui/FormField';
import PasswordField from '@/components/ui/PasswordField';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import { SIGNUP_EMAIL_KEY } from '@/lib/session-storage-keys';
import { validateSignup, type FieldErrors, type SignupField } from '@/lib/validation/user';
import type { ApiErrorBody, User } from '@/types/api';
import styles from './AuthForm.module.css';

const FIELDS: SignupField[] = ['name', 'username', 'email', 'password'];
const emptyValues: Record<SignupField, string> = {
  name: '',
  username: '',
  email: '',
  password: '',
};

export default function SignupForm() {
  const router = useRouter();
  const [values, setValues] = useState(emptyValues);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<SignupField>>({});
  const [apiError, setApiError] = useState<ApiErrorBody | null>(null);
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  function focusField(name: SignupField) {
    const element = formRef.current?.elements.namedItem(name);
    if (element instanceof HTMLElement) element.focus();
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const name = event.target.name as SignupField;
    const { value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const { data, fieldErrors: errors } = validateSignup(values);
    setFieldErrors(errors);
    setApiError(null);

    const firstInvalid = FIELDS.find((field) => errors[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    setPending(true);
    const result = await apiFetch<User>('/users', { method: 'POST', body: data });

    if (result.ok) {
      try {
        sessionStorage.setItem(SIGNUP_EMAIL_KEY, result.data.email);
      } catch {
        // Sem sessionStorage (modo privado restrito): o login só não vem preenchido.
      }
      router.push('/login?created=1');
      return;
    }

    setPending(false);
    setApiError(result.error);
    // Espera o alerta renderizar para levar o foco (e o leitor de tela) até ele.
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  function fieldProps(name: SignupField) {
    return {
      name,
      value: values[name],
      onChange: handleChange,
      error: fieldErrors[name],
    };
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <Stack gap="normal">
        {apiError ? (
          <StatusBanner ref={alertRef} variant="critical" title={apiError.message}>
            {apiError.action}
          </StatusBanner>
        ) : null}

        <FormField
          label="Nome"
          autoComplete="name"
          autoCapitalize="words"
          {...fieldProps('name')}
        />
        <FormField
          label="Username"
          hint="De 3 a 30 caracteres: letras, números e _."
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...fieldProps('username')}
        />
        <FormField
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...fieldProps('email')}
        />
        <PasswordField
          label="Senha"
          hint="De 8 a 72 caracteres."
          autoComplete="new-password"
          {...fieldProps('password')}
        />

        <Button
          type="submit"
          variant="primary"
          size="large"
          block
          loading={pending}
          loadingAnnouncement="Criando conta"
          className={styles.submit}
        >
          Criar conta
        </Button>

        <Text as="p" size="small" className={styles.footer}>
          Já tem conta?{' '}
          <Link as={NextLink} href="/login" className={styles.footerLink}>
            Entrar
          </Link>
        </Text>
      </Stack>
    </form>
  );
}
