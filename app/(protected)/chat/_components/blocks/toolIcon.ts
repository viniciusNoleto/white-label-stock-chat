const TOOL_ICONS: [string, string][] = [
  ['dashboard', 'lucide:layout-dashboard'],
  ['stock_', 'lucide:layers'],
  ['item', 'lucide:scan-barcode'],
  ['product', 'lucide:box'],
  ['unit', 'lucide:ruler'],
  ['categor', 'lucide:tag'],
  ['storage', 'lucide:warehouse'],
  ['package', 'lucide:truck'],
  ['movements', 'lucide:history'],
  ['password', 'lucide:key-round'],
  ['me_', 'lucide:user-round'],
  ['registration', 'lucide:user-plus'],
  ['user', 'lucide:users'],
  ['ui_ask_choice', 'lucide:circle-help'],
];

export function toolIcon(tool: string) {
  return TOOL_ICONS.find(([prefix]) => tool.startsWith(prefix))?.[1] ?? 'lucide:square-function';
}
