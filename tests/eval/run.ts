import { chatCompletion } from '@/libs/agent/llm';
import { detectCreateIntent, routeToolGroups } from '@/libs/agent/router';
import { businessToday, buildSystemPrompt } from '@/libs/agent/prompt';
import { listModelTools } from '@/libs/agent/turn';
import { connectInMemoryClient } from '@/libs/mcp/server';
import { toolsInGroups } from '@/libs/mcp/catalog';
import { readLlmEnv } from '@/libs/env';
import type { LlmTool } from '@/libs/agent/llm';

// Avaliação do modelo local: para cada pedido, a PRIMEIRA ferramenta escolhida precisa estar entre as aceitas.
// Não toca na API nem no banco. Uso: npm run test:eval [-- filtro]

type Case = { prompt: string; accept: string[]; admin?: boolean };

const CASES: Case[] = [
  { prompt: 'mostra o painel do estoque', accept: ['dashboard_get'] },
  { prompt: 'quais itens vencem nos próximos 7 dias?', accept: ['items_list', 'stock_list'] },
  { prompt: 'fiz 8 bolos de cenoura hoje', accept: ['lookup', 'items_create'] },
  { prompt: 'Comprei 4 unidades de Leite em Pó e 8 unidades de morango', accept: ['stock_entry'] },
  { prompt: 'Comprei: 15 caixas para bolo 25 cm com visor, 10 L de creme de leite fresco 35%, 2 Kg de leite condensado, 10Kg de leite em pó integral, 6 L  de leite integral, 25 Kg de morango fresco e 12 ovos brancos grandes.', accept: ['stock_entry'] },
  { prompt: 'cadastra a unidade litro, abreviação L', accept: ['unit_create'] },
  { prompt: 'quero criar um produto novo', accept: ['product_create'] },
  { prompt: 'lista as entregas pendentes', accept: ['packages_list'] },
  { prompt: 'dá baixa no item BOLO-0003, caiu no chão', accept: ['lookup', 'item_write_off'] },
  { prompt: 'quanto perdemos por vencimento este mês?', accept: ['movements_summary'] },
  { prompt: 'quero trocar minha senha', accept: ['password_change'] },
  { prompt: 'tem algum pedido de acesso esperando aprovação?', accept: ['registration_requests_list'], admin: true },
  { prompt: 'cria a categoria Salgados com a cor azul', accept: ['category_create'] },
  { prompt: 'separa 3 bolos de fubá para a Padaria Central', accept: ['lookup', 'package_create'] },
];

async function main() {
  const filter = process.argv[2]?.toLowerCase();
  const env = readLlmEnv();
  const today = businessToday(process.env.BUSINESS_TIMEZONE || 'America/Sao_Paulo');
  const results: { prompt: string; chosen: string; ok: boolean; byModel: boolean; seconds: number }[] = [];

  for (const testCase of CASES.filter(current => !filter || current.prompt.toLowerCase().includes(filter))) {
    const isAdmin = !!testCase.admin;
    const { client, close } = await connectInMemoryClient({ token: 'eval', locale: 'pt-br', isAdmin });
    const groups = routeToolGroups(testCase.prompt, [], isAdmin);
    const tools: LlmTool[] = await listModelTools(client, new Set(toolsInGroups(groups, isAdmin).map(tool => tool.name)));
    await close();

    const system = buildSystemPrompt({ user: { id: 1, name: 'Avaliação', email: 'eval@local', is_admin: isAdmin }, locale: 'pt-br', today, brand: 'StockFlow', noThink: env.noThink });
    const started = Date.now();
    const result = await chatCompletion({ messages: [{ role: 'system', content: system }, { role: 'user', content: testCase.prompt }], tools, env });
    const fallback = result.toolCalls.length ? null : detectCreateIntent(testCase.prompt);
    const effective = result.toolCalls[0]?.name ?? fallback ?? '';
    const chosen = result.toolCalls[0]?.name ?? (fallback ? `${fallback} (rede de segurança; modelo respondeu em texto)` : `(texto) ${result.content.slice(0, 60)}`);
    const ok = testCase.accept.includes(effective);
    const seconds = Math.round((Date.now() - started) / 1000);

    results.push({ prompt: testCase.prompt, chosen, ok, byModel: ok && !fallback, seconds });
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${String(seconds).padStart(4)}s  ${testCase.prompt}  →  ${chosen} ${result.toolCalls[0]?.arguments ?? ''}`);
  }

  const passed = results.filter(result => result.ok).length;
  const byModel = results.filter(result => result.byModel).length;

  console.log(`\n${passed}/${results.length} corretos com ${env.model} (${byModel} pelo próprio modelo, ${passed - byModel} pela rede de segurança).`);
  process.exitCode = passed === results.length ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
