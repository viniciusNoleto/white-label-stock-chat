import 'server-only';

import { z } from 'zod';
import { defineTool } from '../types';
import { runStockApi } from '../call';

export const meGetTool = defineTool({
  name: 'me_get',
  description: 'Dados do usuário logado (nome, e-mail, se é administrador).',
  group: 'account',
  interaction: 'auto',
  readOnly: true,
  view: 'me',
  input: {},
  run: ctx => runStockApi<any>(ctx, { path: '/auth/me' }, data => `Usuário: ${data.user.name} (${data.user.email})${data.user.is_admin ? ', administrador' : ''}.`, data => data.user),
});

export const passwordChangeTool = defineTool({
  name: 'password_change',
  description: 'Troca a senha do próprio usuário. Chame sem argumentos: o usuário digita as senhas no formulário.',
  group: 'account',
  interaction: 'form',
  sensitive: ['current_password', 'password'],
  resultView: 'success',
  input: {
    current_password: z.string().min(1).optional(),
    password: z.string().min(8).max(255).optional(),
  },
  form: {
    fields: [
      { name: 'current_password', type: 'password', required: true, span: 12 },
      { name: 'password', type: 'password', required: true, min: 8, max: 255, span: 12 },
    ],
  },
  run: (ctx, args) => runStockApi<any>(
    ctx,
    { method: 'PUT', path: '/auth/password', body: args },
    () => 'Senha alterada; as outras sessões foram encerradas.',
    session => ({ session }),
  ),
});
