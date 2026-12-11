import type { FormVariant } from '@/src/shared/chat/forms';
import type { FormVariantDefinition } from '../types';
import { adjustQuantityVariant } from './adjustQuantity';
import { createItemsVariant } from './createItems';
import { packageVariant } from './package';
import { productVariant } from './product';
import { updateItemVariant } from './updateItem';

export const FORM_VARIANTS: Record<FormVariant, FormVariantDefinition> = {
  createItems: createItemsVariant,
  adjustQuantity: adjustQuantityVariant,
  updateItem: updateItemVariant,
  product: productVariant,
  package: packageVariant,
};
