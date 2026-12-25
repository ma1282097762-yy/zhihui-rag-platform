import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { apiFetch } from '../api/client';
import { TOKEN_KEY } from '../api/client';
import { SettingsPage } from './SettingsPage';

vi.mock('../auth', () => ({ useAuth: () => ({ me: { user: { id: 'self', email: 'old@example.com' }, role: 'admin' } }) }));
vi.mock('../api/client', async (importOriginal) => ({ ...await importOriginal<typeof import('../api/client')>(), apiFetch: vi.fn() }));

afterEach(() => { cleanup(); vi.clearAllMocks(); window.localStorage.clear(); });

function LoginResult() { const location = useLocation(); return <div>{JSON.stringify(location.state)}</div>; }
function open() {
  render(<MemoryRouter initialEntries={['/settings?tab=account']}><Routes>
    <Route path="/settings" element={<SettingsPage />} /><Route path="/login" element={<LoginResult />} />
  </Routes></MemoryRouter>);
}

test('password mismatch keeps account untouched', async () => {
  open();
  fireEvent.change(screen.getByLabelText('当前密码'), { target: { value: 'old-password' } });
  fireEvent.change(screen.getByLabelText('新密码'), { target: { value: 'new-password' } });
  fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'different-password' } });
  fireEvent.click(screen.getByRole('button', { name: '保存并重新登录' }));
  expect(await screen.findByText('两次输入的新密码不一致')).toBeVisible();
  expect(apiFetch).not.toHaveBeenCalled();
});

test('email-only change clears the old login and returns to login with new email', async () => {
  vi.mocked(apiFetch).mockResolvedValue(undefined);
  window.localStorage.setItem(TOKEN_KEY, 'test-session');
  open();
  fireEvent.change(screen.getByLabelText('登录邮箱'), { target: { value: 'new@example.com' } });
  fireEvent.change(screen.getByLabelText('当前密码'), { target: { value: 'old-password' } });
  fireEvent.click(screen.getByRole('button', { name: '保存并重新登录' }));
  await waitFor(() => expect(screen.getByText(/credentialsUpdated/)).toBeVisible());
  expect(apiFetch).toHaveBeenCalledWith('/auth/me/credentials', { method: 'PUT', body: JSON.stringify({ email: 'new@example.com', current_password: 'old-password' }) });
  expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
});
