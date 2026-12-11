'use client';

import { Icon } from '@iconify/react';
import { Menu, useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsFor } from '@/src/components/utils/For';

const OPTIONS: { value: MantineColorScheme; icon: string; labelKey: string }[] = [
  { value: 'light', icon: 'lucide:sun', labelKey: 'header.colorScheme.light' },
  { value: 'dark', icon: 'lucide:moon', labelKey: 'header.colorScheme.dark' },
  { value: 'auto', icon: 'lucide:monitor', labelKey: 'header.colorScheme.auto' },
];

export function ColorSchemeSwitcher() {
  const { t } = useTranslation();
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const current = OPTIONS.find(option => option.value === colorScheme) ?? OPTIONS[2];

  return (
    <Menu
      position="bottom-end"
      width={176}
    >
      <Menu.Target>
        <FormButton
          variant="default"
          icon={current.icon}
          tooltip={t('header.colorScheme.label')}
          className="px-2.5!"
        />
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>
          {t('header.colorScheme.label')}
        </Menu.Label>

        <UtilsFor
          each={OPTIONS}
          eachKey={({ item }) => item.value}
        >
          {({ item }) => (
            <Menu.Item
              leftSection={(
                <Icon
                  icon={item.icon}
                  className="size-4"
                />
              )}
              rightSection={item.value === colorScheme ? (
                <Icon
                  icon="lucide:check"
                  className="size-4 text-primary-500"
                />
              ) : null}
              onClick={() => setColorScheme(item.value)}
            >
              {t(item.labelKey)}
            </Menu.Item>
          )}
        </UtilsFor>
      </Menu.Dropdown>
    </Menu>
  );
}
