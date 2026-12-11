'use client';

import type { IBlock } from '@/src/resources/block/models/Block';
import type { ViewPayload } from '@/src/shared/chat/blocks';
import { UtilsIf } from '@/src/components/utils/If';
import { ViewOriginContext } from '../ChatContext';
import { DashboardView } from './DashboardView';
import { ListView } from './ListView';
import { LIST_CONFIGS } from './listConfigs';
import { ItemView, LookupView, MeView, PackageView, ProductView, RegistryView, SuccessView } from './DetailViews';

export function ViewRenderer({ block, payload }: { block: IBlock; payload: ViewPayload }) {
  const { view, data } = payload;

  if (view === 'items' && Array.isArray(data.items) && !data.meta) {
    return (
      <ListView
        block={block}
        kind="items"
        data={data}
      />
    );
  }

  return (
    <ViewOriginContext.Provider value={block.id}>
      <UtilsIf
        cases={[
          { condition: view === 'dashboard', content: () => <DashboardView data={data} /> },
          { condition: view in LIST_CONFIGS, content: () => <ListView block={block} kind={view} data={data} /> },
          { condition: view === 'item', content: () => <ItemView data={data} /> },
          { condition: view === 'product', content: () => <ProductView data={data} /> },
          { condition: view === 'unit' || view === 'category' || view === 'storage', content: () => <RegistryView kind={view as 'unit'} data={data} /> },
          { condition: view === 'package', content: () => <PackageView data={data} /> },
          { condition: view === 'me', content: () => <MeView data={data} /> },
          { condition: view === 'lookup', content: () => <LookupView data={data} /> },
          { content: () => <SuccessView data={data} /> },
        ]}
      />
    </ViewOriginContext.Provider>
  );
}
