'use client';

import { TextInput } from '@mantine/core';
import type { FormVariantDefinition } from '../types';

export const updateItemVariant: FormVariantDefinition = {
  before: ({ t, context }) => (
    <TextInput
      label={t('chat.forms.labels.code')}
      description={t('chat.forms.descriptions.code')}
      value={context.code ?? ''}
      disabled
    />
  ),
};
