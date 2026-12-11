'use client';

import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import * as yup from 'yup';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Form } from '@/src/components/form/Form';
import { FormButton } from '@/src/components/form/Button';
import { FormTextInput } from '@/src/components/form/TextInput';
import { FormPassword } from '@/src/components/form/Password';
import { useValidatedFormState } from '@/src/utils/state';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import { registerUserService } from '../services/registerUser';

const PASSWORD_MIN = 8;

export function useRegisterLogicData({ onSuccess }: { onSuccess: (email: string) => void }) {
  const { t, i18n } = useTranslation();

  const registerSchema = useMemo(() => yup.object({
    name: yup.string().default('').trim().required(t('auth.register.validation.nameRequired')).max(150),
    email: yup.string().default('').required(t('auth.login.validation.emailRequired')).email(t('auth.login.validation.emailInvalid')),
    password: yup.string().default('').min(PASSWORD_MIN, t('auth.register.validation.passwordMin', { min: PASSWORD_MIN })).required(t('auth.login.validation.passwordRequired')),
    password_confirmation: yup.string().default('').required(t('auth.register.validation.passwordConfirmationRequired')).oneOf([yup.ref('password')], t('auth.register.validation.passwordMismatch')),
  }), [t]);

  const registerValidatedFormState = useValidatedFormState(registerSchema);

  const registerMutation = useMutation({
    mutationFn: () => {
      const { name, email, password } = registerValidatedFormState.state;

      return registerUserService({ body: { name, email, password } });
    },
    onSuccess: () => {
      onSuccess(registerValidatedFormState.state.email);
    },
    onError: (err: any) => {
      notifications.show({
        title: t('common.notifications.errorTitle'),
        message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('auth.register.notifications.error'),
        color: 'red',
      });
    },
  });

  return { registerValidatedFormState, registerMutation };
}

export function RegisterLogicComponent({ logicData }: { logicData: ReturnType<typeof useRegisterLogicData> }) {
  const { t } = useTranslation();

  const {
    registerValidatedFormState: { field: registerField, validate: registerValidate },
    registerMutation: { mutate: register, isLoading: registerIsLoading },
  } = logicData;

  async function submit() {
    if (!await registerValidate()) return;
    register();
  }

  return (
    <Form
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormTextInput
        label={t('auth.register.name.label')}
        placeholder={t('auth.register.name.placeholder')}
        autoComplete="name"
        {...registerField('name')}
        required
      />

      <FormTextInput
        label={t('auth.login.email.label')}
        placeholder={t('auth.login.email.placeholder')}
        autoComplete="email"
        {...registerField('email')}
        required
      />

      <FormPassword
        label={t('auth.login.password.label')}
        placeholder={t('auth.register.password.placeholder', { min: PASSWORD_MIN })}
        autoComplete="new-password"
        {...registerField('password')}
        required
      />

      <FormPassword
        label={t('auth.register.passwordConfirmation.label')}
        placeholder={t('auth.register.passwordConfirmation.placeholder')}
        autoComplete="new-password"
        {...registerField('password_confirmation')}
        required
      />

      <FormButton
        type="submit"
        color="primary"
        rightIcon="lucide:send"
        loading={registerIsLoading}
        fullWidth
      >
        {t('auth.register.submit')}
      </FormButton>
    </Form>
  );
}
