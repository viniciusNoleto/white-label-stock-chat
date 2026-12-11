import { afterEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '../test-utils';
import { ChatContext, type ChatContextValue } from '@/app/(protected)/chat/_components/ChatContext';
import { BlockRenderer } from '@/app/(protected)/chat/_components/blocks/BlockRenderer';
import { DynamicForm } from '@/app/(protected)/chat/_components/forms/DynamicForm';
import type { IBlock } from '@/resources/block/models/Block';
import type { FormField } from '@/shared/chat/forms';
import i18n from '@/libs/i18n';

function chat(overrides: Partial<ChatContextValue> = {}): ChatContextValue {
  return { isAdmin: true, busy: false, updateBlock: vi.fn(), runAction: vi.fn(), sendText: vi.fn(), ...overrides };
}

function renderBlock(block: IBlock, context = chat()) {
  renderWithProviders(
    <ChatContext.Provider value={context}>
      <BlockRenderer block={block} />
    </ChatContext.Provider>,
  );

  return context;
}

const block = (data: Partial<IBlock>): IBlock => ({ id: 'b1', kind: 'view', tool: 'units_list', status: 'done', args: {}, payload: {}, created_at: '', ...data });

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({ success: status < 400, message: { 'pt-br': 'ok', 'es-mx': 'ok', 'en-us': 'ok' }, data }), { status, headers: { 'content-type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('formulário dinâmico', () => {
  const fields: FormField[] = [
    { name: 'name', type: 'text', required: true, max: 100 },
    { name: 'abbreviation', type: 'text', required: true, max: 20 },
    { name: 'shelf_life_days', type: 'integer', min: 1 },
  ];

  it('valida obrigatórios antes de enviar', async () => {
    const onSubmit = vi.fn();

    renderWithProviders(<DynamicForm fields={fields} values={{ name: 'Quilo' }} submitLabel="Salvar" onSubmit={onSubmit} onCancel={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(await screen.findAllByText('Campo obrigatório.')).not.toHaveLength(0);
  });

  it('envia os valores pré-preenchidos e editados', async () => {
    const onSubmit = vi.fn();

    renderWithProviders(<DynamicForm fields={fields} values={{ name: 'Quilograma' }} submitLabel="Salvar" onSubmit={onSubmit} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByRole('textbox', { name: /Abreviação/ }), 'kg');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Quilograma', abbreviation: 'kg' })));
  });
});

describe('blocos', () => {
  it('lista com ações por linha dispara a ferramenta certa', async () => {
    const context = renderBlock(block({ payload: { view: 'units', data: { items: [{ id: 4, name: 'Quilograma', abbreviation: 'kg' }], meta: { page: 1, per_page: 20, total: 1, last_page: 1 } } } }));

    expect(screen.getByText('Quilograma')).toBeInTheDocument();
    expect(screen.getByText('Unidades')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    expect(context.runAction).toHaveBeenCalledWith('unit_delete', { id: 4 }, 'b1');
  });

  it('confirmação mostra os dados traduzidos e confirma pela API do chat', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(block({ kind: 'confirm', tool: 'item_write_off', status: 'done', payload: { lines: [], result: { view: 'success', data: { summary: 'Baixa feita.' } } } })));
    vi.stubGlobal('fetch', fetchMock);

    const context = renderBlock(block({ kind: 'confirm', tool: 'item_write_off', status: 'pending', subject: 'BOLO-0003', payload: { lines: [{ field: 'reason', value: 'damaged', enumName: 'writeOffReason' }], irreversible: true, destructive: true } }));

    expect(screen.getByText('Avariado')).toBeInTheDocument();
    expect(screen.getByText('Esta ação não pode ser desfeita.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(context.updateBlock).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith('/api/chat/blocks/b1/interaction', expect.objectContaining({ method: 'POST', body: JSON.stringify({ action: 'confirm' }) }));
  });

  it('resultado de formulário concluído aparece no lugar do formulário', () => {
    renderBlock(block({ kind: 'form', tool: 'unit_create', status: 'done', payload: { form: { fields: [] }, values: {}, result: { view: 'unit', data: { id: 2, name: 'Litro', abbreviation: 'L' } } } }));

    expect(screen.getByText('Concluído', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Litro')).toBeInTheDocument();
  });

  it('escolha envia a opção como próxima mensagem', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(block({ kind: 'choice', tool: 'ui_ask_choice', status: 'done', payload: { question: 'Qual?', options: ['Bolo de cenoura', 'Bolo de fubá'], chosen: 'Bolo de fubá' } }))));

    const context = renderBlock(block({ kind: 'choice', tool: 'ui_ask_choice', status: 'pending', payload: { question: 'Qual?', options: ['Bolo de cenoura', 'Bolo de fubá'] } }));

    await userEvent.click(screen.getByRole('button', { name: 'Bolo de fubá' }));

    await waitFor(() => expect(context.sendText).toHaveBeenCalledWith('Bolo de fubá'));
  });

  it('erro mostra a mensagem no idioma e o id da requisição', async () => {
    await i18n.changeLanguage('en-us');

    renderBlock(block({ kind: 'error', tool: 'product_delete', status: 'failed', payload: { error: { code: 'in_use', message: { 'pt-br': 'Em uso.', 'es-mx': 'En uso.', 'en-us': 'In use.' }, requestId: 'req-1' } } }));

    expect(screen.getByText('In use.')).toBeInTheDocument();
    expect(screen.getByText('Request: req-1')).toBeInTheDocument();

    await i18n.changeLanguage('pt-br');
  });
});
