import { expect, test, type Page } from '@playwright/test';

const EMAIL = process.env.COVERAGE_API_EMAIL ?? '';
const PASSWORD = process.env.COVERAGE_API_PASSWORD ?? '';

async function login(page: Page) {
  await page.goto('/auth/login');
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/chat/);
}

async function seedConversation(page: Page) {
  const created = await (await page.request.post('/api/chat/conversations', { data: { title: 'E2E · visualizações' } })).json();
  const id = created.data.id as string;

  for (const tool of ['dashboard_get', 'stock_list', 'products_list', 'units_list', 'product_create']) {
    const response = await page.request.post(`/api/chat/conversations/${id}/actions`, { data: { tool, args: {} } });
    expect(response.ok(), tool).toBeTruthy();
  }

  return id;
}

test('login e chat vazio', async ({ page }) => {
  await page.goto('/auth/login');
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'test-results/screens/01-login.png', fullPage: true });

  await login(page);
  await expect(page.getByText('O que vamos fazer no estoque hoje?')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'test-results/screens/02-chat-vazio.png' });
});

test('conversa com visualizações, formulário, confirmação e tema escuro', async ({ page }) => {
  await login(page);
  const id = await seedConversation(page);

  await page.goto(`/chat/${id}`);
  await expect(page.locator('[data-block-tool="dashboard_get"]')).toBeVisible();
  await expect(page.locator('[data-block-tool="product_create"]')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'test-results/screens/03-painel.png' });

  await page.locator('[data-block-tool="units_list"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/screens/04-listas.png' });

  await page.locator('[data-block-tool="product_create"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/screens/05-formulario.png' });

  await page.locator('[data-block-tool="units_list"]').getByRole('button', { name: 'Excluir' }).first().click();
  const confirm = page.locator('[data-block-kind="confirm"]').last();
  await expect(confirm).toBeVisible();
  await confirm.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/screens/06-confirmacao.png' });
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(confirm.getByText('Cancelado.')).toBeVisible();

  await page.getByRole('button', { name: 'Tema' }).click();
  await page.getByRole('menuitem', { name: 'Escuro' }).click();
  await page.locator('[data-block-tool="dashboard_get"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/screens/07-escuro.png' });
  await page.getByRole('button', { name: 'Tema' }).click();
  await page.getByRole('menuitem', { name: 'Claro' }).click();

  await page.getByRole('button', { name: 'Nova conversa' }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByText('O que vamos fazer no estoque hoje?')).toBeVisible();

  await page.request.delete(`/api/chat/conversations/${id}`);
});
