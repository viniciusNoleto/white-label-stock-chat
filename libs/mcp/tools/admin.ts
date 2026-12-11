import 'server-only';

import { z } from 'zod';
import { defineTool, type ToolContext } from '../types';
import { callStockApi, runStockApi } from '../call';
import { listSummary } from '../summary';
import { DEFAULT_PER_PAGE, idSchema, pageSchema, perPageSchema, searchSchema } from '../schemas';

type User = { id: number; name: string; email: string; is_admin: boolean };

async function userSubject(ctx: ToolContext, id: number) {
  const result = await callStockApi<any>(ctx, { path: '/users', query: { per_page: 100 } });
  const user = result.ok ? (result.data.items as User[]).find(candidate => candidate.id === id) : null;

  return user ? `${user.name} (${user.email})` : null;
}

async function requestSubject(ctx: ToolContext, id: number) {
  const result = await callStockApi<any>(ctx, { path: '/registration-requests', query: { per_page: 100 } });
  const request = result.ok ? (result.data.items as User[]).find(candidate => candidate.id === id) : null;

  return request ? `${request.name} (${request.email})` : null;
}

export const usersListTool = defineTool({
  name: 'users_list',
  description: 'Lista os usuários com acesso (admins primeiro).',
  group: 'admin',
  interaction: 'auto',
  admin: true,
  readOnly: true,
  view: 'users',
  paginated: true,
  input: {
    search: searchSchema.describe('Nome ou e-mail'),
    page: pageSchema,
    per_page: perPageSchema,
  },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/users', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('usuários', data.items, data.meta, (user: User) => `#${user.id} ${user.name} (${user.email})${user.is_admin ? ' · admin' : ''}`)),
});

export const userDeleteTool = defineTool({
  name: 'user_delete',
  description: 'Remove o acesso de um usuário comum (encerra as sessões). Administradores não podem ser removidos.',
  group: 'admin',
  interaction: 'confirm',
  admin: true,
  destructive: true,
  irreversible: true,
  input: {
    id: idSchema.describe('Id do usuário (use lookup kind=user)'),
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.userDelete', labelKey: 'chat.blocks.confirmLabels.delete' },
  subject: (ctx, { id }) => userSubject(ctx, id),
  run: (ctx, { id }) => runStockApi(ctx, { method: 'DELETE', path: `/users/${id}` }, () => `Usuário #${id} removido.`, () => ({ id })),
});

export const userResetPasswordTool = defineTool({
  name: 'user_reset_password',
  description: 'Define uma nova senha para um usuário comum que esqueceu a dele. Chame só com o id: a senha é digitada no formulário.',
  group: 'admin',
  interaction: 'form',
  admin: true,
  sensitive: ['password'],
  resultView: 'success',
  input: {
    id: idSchema.describe('Id do usuário (use lookup kind=user)'),
    password: z.string().min(8).max(255).optional(),
  },
  form: {
    fields: [
      { name: 'password', type: 'password', required: true, min: 8, max: 255, span: 12 },
    ],
  },
  subject: (ctx, { id }) => userSubject(ctx, id),
  run: (ctx, { id, password }) => runStockApi(ctx, { method: 'PUT', path: `/users/${id}/password`, body: { password } }, () => `Senha do usuário #${id} redefinida; as sessões dele foram encerradas.`, () => ({ id })),
});

export const registrationRequestsListTool = defineTool({
  name: 'registration_requests_list',
  description: 'Lista os pedidos de cadastro pendentes de aprovação.',
  group: 'admin',
  interaction: 'auto',
  admin: true,
  readOnly: true,
  view: 'registration_requests',
  paginated: true,
  input: {
    search: searchSchema.describe('Nome ou e-mail'),
    page: pageSchema,
    per_page: perPageSchema,
  },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/registration-requests', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('pedidos de cadastro', data.items, data.meta, (request: User) => `#${request.id} ${request.name} (${request.email})`)),
});

export const registrationApproveTool = defineTool({
  name: 'registration_approve',
  description: 'Aprova um pedido de cadastro: cria o usuário.',
  group: 'admin',
  interaction: 'confirm',
  admin: true,
  input: {
    id: idSchema.describe('Id do pedido'),
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.registrationApprove', labelKey: 'chat.blocks.confirmLabels.approve' },
  subject: (ctx, { id }) => requestSubject(ctx, id),
  run: (ctx, { id }) => runStockApi<User>(ctx, { method: 'POST', path: `/registration-requests/${id}/approve` }, user => `Pedido aprovado: ${user.name} (${user.email}) já pode entrar.`),
});

export const registrationRejectTool = defineTool({
  name: 'registration_reject',
  description: 'Recusa (exclui) um pedido de cadastro.',
  group: 'admin',
  interaction: 'confirm',
  admin: true,
  destructive: true,
  input: {
    id: idSchema.describe('Id do pedido'),
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.registrationReject', labelKey: 'chat.blocks.confirmLabels.reject' },
  subject: (ctx, { id }) => requestSubject(ctx, id),
  run: (ctx, { id }) => runStockApi(ctx, { method: 'DELETE', path: `/registration-requests/${id}` }, () => `Pedido #${id} recusado.`, () => ({ id })),
});
