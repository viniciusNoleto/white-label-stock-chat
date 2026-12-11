import 'server-only';

import type { StockTool, ToolGroup } from './types';
import { dashboardGetTool } from './tools/dashboard';
import { itemAdjustQuantityTool, itemGetTool, itemUpdateTool, itemWriteOffTool, itemsCreateTool, itemsListTool, stockEntryTool, stockListTool } from './tools/stock';
import { productCreateTool, productDeleteTool, productGetTool, productUpdateTool, productsListTool } from './tools/products';
import { categoryTools, storageTools, unitTools } from './tools/registry';
import { packageCreateTool, packageDeleteTool, packageDeliverTool, packageGetTool, packageUpdateTool, packagesListTool } from './tools/deliveries';
import { movementsListTool, movementsSummaryTool } from './tools/audit';
import { meGetTool, passwordChangeTool } from './tools/account';
import { registrationApproveTool, registrationRejectTool, registrationRequestsListTool, userDeleteTool, userResetPasswordTool, usersListTool } from './tools/admin';
import { lookupTool } from './tools/lookup';

export const STOCK_TOOLS: StockTool<any>[] = [
  lookupTool,
  dashboardGetTool,
  stockListTool,
  itemsListTool,
  itemGetTool,
  itemsCreateTool,
  stockEntryTool,
  itemUpdateTool,
  itemAdjustQuantityTool,
  itemWriteOffTool,
  productsListTool,
  productGetTool,
  productCreateTool,
  productUpdateTool,
  productDeleteTool,
  ...unitTools,
  ...categoryTools,
  ...storageTools,
  packagesListTool,
  packageGetTool,
  packageCreateTool,
  packageUpdateTool,
  packageDeleteTool,
  packageDeliverTool,
  movementsListTool,
  movementsSummaryTool,
  meGetTool,
  passwordChangeTool,
  usersListTool,
  userDeleteTool,
  userResetPasswordTool,
  registrationRequestsListTool,
  registrationApproveTool,
  registrationRejectTool,
];

const TOOLS_BY_NAME = new Map(STOCK_TOOLS.map(tool => [tool.name, tool]));

export function findStockTool(name: string): StockTool<any> | undefined {
  return TOOLS_BY_NAME.get(name);
}

export function toolsForUser(isAdmin: boolean) {
  return STOCK_TOOLS.filter(tool => isAdmin || !tool.admin);
}

export function toolsInGroups(groups: ToolGroup[], isAdmin: boolean) {
  return toolsForUser(isAdmin).filter(tool => tool.group === 'lookup' || groups.includes(tool.group));
}
