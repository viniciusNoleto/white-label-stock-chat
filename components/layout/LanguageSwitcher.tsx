'use client';

import { Icon } from '@iconify/react';
import { Menu } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsFor } from '@/src/components/utils/For';
import { LANGUAGE_STORAGE_KEY } from '@/src/libs/i18n';
import { SUPPORTED_LOCALES, type SupportedLocale } from '@/src/shared/constants/locale';

const LOCALE_FLAGS: Record<SupportedLocale, string> = {
  'pt-br': 'circle-flags:br',
  'es-mx': 'circle-flags:mx',
  'en-us': 'circle-flags:us',
};

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  function changeLanguage(locale: SupportedLocale) {
    i18n.changeLanguage(locale);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
  }

  return (
    <Menu
      position="bottom-end"
      width={208}
    >
      <Menu.Target>
        <FormButton
          variant="default"
          tooltip={t('language.label')}
          aria-label={t('language.label')}
          className="px-2.5!"
        >
          <Icon
            icon={LOCALE_FLAGS[i18n.language as SupportedLocale] ?? LOCALE_FLAGS['pt-br']}
            className="size-5"
          />
        </FormButton>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>
          {t('language.label')}
        </Menu.Label>

        <UtilsFor
          each={[...SUPPORTED_LOCALES]}
          eachKey={({ item }) => item}
        >
          {({ item }) => (
            <Menu.Item
              leftSection={(
                <Icon
                  icon={LOCALE_FLAGS[item]}
                  className="size-4"
                />
              )}
              rightSection={item === i18n.language ? (
                <Icon
                  icon="lucide:check"
                  className="size-4 text-primary-500"
                />
              ) : null}
              onClick={() => changeLanguage(item)}
            >
              {t(`language.${item}`)}
            </Menu.Item>
          )}
        </UtilsFor>
      </Menu.Dropdown>
    </Menu>
  );
}
