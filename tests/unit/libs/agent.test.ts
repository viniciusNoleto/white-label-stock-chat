// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ db: {}, closeDb: vi.fn() }));

import { createThinkFilter, extractInlineToolCalls } from '@/libs/agent/llm';
import { DEFAULT_GROUPS, detectCreateIntent, routeToolGroups } from '@/libs/agent/router';
import { toLlmHistory } from '@/libs/agent/turn';
import { formValuesToArgs } from '@/libs/agent/interactions';
import { businessToday, buildSystemPrompt } from '@/libs/agent/prompt';
import { findStockTool } from '@/libs/mcp/catalog';

function filtered(chunks: string[]) {
  let text = '';
  const filter = createThinkFilter((part) => {
    text += part;
  });

  chunks.forEach(chunk => filter.push(chunk));
  filter.flush();

  return text;
}

const row = (data: Record<string, any>) => ({ id: 1, seq: 1, conversation_id: 'c', content: '', tool_calls: null, tool_call_id: null, visible: true, created_at: new Date(), ...data }) as any;

describe('filtro de raciocínio', () => {
  it('remove <think> mesmo quebrado entre pedaços do stream', () => {
    expect(filtered(['<thi', 'nk>planejando', '...</th', 'ink>Olá', ' mundo'])).toBe('Olá mundo');
    expect(filtered(['Antes <think>x</think>depois'])).toBe('Antes depois');
    expect(filtered(['sem tags'])).toBe('sem tags');
  });
});

describe('chamadas de ferramenta no texto', () => {
  it('extrai <tool_call> JSON e limpa o conteúdo', () => {
    const result = extractInlineToolCalls('Vou ver.<tool_call>{"name":"units_list","arguments":{"search":"kg"}}</tool_call>');

    expect(result.content).toBe('Vou ver.');
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0].name).toBe('units_list');
    expect(JSON.parse(result.toolCalls[0].arguments)).toEqual({ search: 'kg' });
  });

  it('mantém o texto quando o JSON é inválido', () => {
    const result = extractInlineToolCalls('<tool_call>{quebrado</tool_call>');

    expect(result.toolCalls).toHaveLength(0);
    expect(result.content).toContain('quebrado');
  });
});

describe('roteamento de grupos de ferramentas', () => {
  it('escolhe grupos por palavra-chave, com acentos e maiúsculas', () => {
    expect(routeToolGroups('Quais ENTREGAS estão pendentes?', [], false)).toEqual(expect.arrayContaining(['deliveries', 'products']));
    expect(routeToolGroups('cria uma categoria nova', [], false)).toContain('categories');
    expect(routeToolGroups('mostre o histórico de movimentações', [], false)).toContain('audit');
  });

  it('usa os grupos padrão ou os anteriores quando nada casa', () => {
    expect(routeToolGroups('oi', [], false)).toEqual(DEFAULT_GROUPS);
    expect(routeToolGroups('e ontem?', ['audit'], false)).toEqual(['audit']);
  });

  it('nunca libera administração para quem não é administrador', () => {
    expect(routeToolGroups('aprova o pedido de acesso da Ana', [], false)).not.toContain('admin');
    expect(routeToolGroups('aprova o pedido de acesso da Ana', [], true)).toContain('admin');
  });
});

describe('intenção de cadastro (rede de segurança)', () => {
  it('reconhece pedidos de cadastro sem dados', () => {
    expect(detectCreateIntent('quero criar um produto novo')).toBe('product_create');
    expect(detectCreateIntent('Cadastrar categoria')).toBe('category_create');
    expect(detectCreateIntent('nova unidade de medida')).toBe('unit_create');
    expect(detectCreateIntent('quiero crear un paquete de entrega')).toBe('package_create');
    expect(detectCreateIntent('add a new storage')).toBe('storage_create');
    expect(detectCreateIntent('Registrar uma produção')).toBe('items_create');
    expect(detectCreateIntent('registrar producción')).toBe('items_create');
    expect(detectCreateIntent('add a production batch')).toBe('items_create');
  });

  it('ignora perguntas e pedidos de leitura', () => {
    expect(detectCreateIntent('quantos produtos novos cadastramos?')).toBeNull();
    expect(detectCreateIntent('lista os produtos de novembro')).toBeNull();
    expect(detectCreateIntent('mostra o painel')).toBeNull();
  });
});

describe('histórico para o modelo', () => {
  it('converte notas em mensagens do usuário e descarta resultados órfãos', () => {
    const history = toLlmHistory([
      row({ role: 'tool', content: 'órfão', tool_call_id: 'x' }),
      row({ role: 'user', content: 'lista unidades' }),
      row({ role: 'assistant', content: '', tool_calls: [{ id: 'a', name: 'units_list', arguments: '{}' }] }),
      row({ role: 'tool', content: '2 unidades', tool_call_id: 'a' }),
      row({ role: 'note', content: '[ação pela interface] criou unidade' }),
    ]);

    expect(history.map(message => message.role)).toEqual(['user', 'assistant', 'tool', 'user']);
    expect(history[3].content).toContain('ação pela interface');
  });

  it('remove tool_calls sem resposta', () => {
    const history = toLlmHistory([
      row({ role: 'user', content: 'oi' }),
      row({ role: 'assistant', content: 'ok', tool_calls: [{ id: 'sem-resposta', name: 'dashboard_get', arguments: '{}' }] }),
    ]);

    expect(history[1]).toEqual({ role: 'assistant', content: 'ok' });
  });
});

describe('valores do formulário para argumentos', () => {
  it('converte tipos e omite campos vazios na criação', () => {
    const tool = findStockTool('product_create')!;
    const args = formValuesToArgs(tool, { args: {}, payload: {} } as any, { name: 'Bolo', sku: '', unit_id: '2', shelf_life_days: 5, is_atomic: false, category_ids: ['1', '3'], components: [{ id: '4', quantity_required: '0,5' }] });

    expect(args).toEqual({ name: 'Bolo', unit_id: 2, shelf_life_days: 5, is_atomic: false, category_ids: [1, 3], components: [{ id: 4, quantity_required: '0.5' }] });
  });

  it('na edição envia só o que mudou', () => {
    const tool = findStockTool('unit_update')!;
    const args = formValuesToArgs(tool, { args: { id: 9 }, payload: { initial: { name: 'Quilo', abbreviation: 'kg' } } } as any, { name: 'Quilograma', abbreviation: 'kg' });

    expect(args).toEqual({ id: 9, name: 'Quilograma' });
  });
});

describe('prompt do sistema', () => {
  it('usa a data do negócio no fuso configurado', () => {
    expect(businessToday('America/Sao_Paulo', new Date('2026-12-11T02:00:00Z'))).toBe('2026-12-10');
  });

  it('inclui o usuário, a data e o idioma de resposta', () => {
    const prompt = buildSystemPrompt({ user: { id: 1, name: 'Ana', email: 'a@a.com', is_admin: false }, locale: 'es-mx', today: '2026-12-11', brand: 'StockFlow', noThink: true });

    expect(prompt).toContain('2026-12-11');
    expect(prompt).toContain('2026-12-01 a 2026-12-11');
    expect(prompt).toContain('Ana');
    expect(prompt).toContain('/no_think');
  });
});
