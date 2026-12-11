'use client';

import { useState } from 'react';
import { Textarea } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsIf } from '@/src/components/utils/If';

const MAX_LENGTH = 4000;

export function Composer({ busy, onSend, onStop }: { busy: boolean; onSend: (text: string) => void; onStop: () => void }) {
  const { t } = useTranslation();

  const [text, setText] = useState('');

  function submit() {
    if (!text.trim() || busy) return;

    onSend(text);
    setText('');
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex items-end gap-2 border border-gray-200 bg-white p-2 focus-within:border-primary-400 dark:border-neutral-800 dark:bg-neutral-900 dark:focus-within:border-primary-700"
    >
      <Textarea
        aria-label={t('chat.composer.label')}
        placeholder={t('chat.composer.placeholder')}
        value={text}
        maxLength={MAX_LENGTH}
        autosize
        minRows={1}
        maxRows={6}
        variant="unstyled"
        className="flex-1 px-2"
        onChange={event => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />

      <UtilsIf
        cases={[
          {
            condition: busy,
            content: () => (
              <FormButton
                variant="default"
                icon="lucide:square"
                tooltip={t('chat.composer.stop')}
                onClick={onStop}
              />
            ),
          },
          {
            content: () => (
              <FormButton
                type="submit"
                color="primary"
                icon="lucide:send-horizontal"
                tooltip={t('chat.composer.send')}
                disabled={!text.trim()}
              />
            ),
          },
        ]}
      />
    </form>
  );
}
