import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth';
import { Field, Notice, Spinner } from '../components/ui';

export function LoginPage() {
  const { me, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState((location.state as { email?: string } | null)?.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const from = (location.state as { from?: string } | null)?.from ?? '/workbench';

  if (me) return <Navigate to={from} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-shell">
      <form className="card login-card" onSubmit={(event) => void submit(event)}>
        <div className="row" style={{ marginBottom: 20 }}>
          <span className="nav-logo" style={{ margin: 0 }}>汇</span>
          <div><h1 style={{ fontSize: 20 }}>知汇 AI 应用中台</h1><p className="faint">知识库 · Agent · 可观测 · 评测</p></div>
        </div>
        {(location.state as { credentialsUpdated?: boolean } | null)?.credentialsUpdated ? <Notice tone="success">账号已更新，请使用新的登录信息登录。</Notice> : null}
        {error ? <div style={{ marginBottom: 14 }}><Notice tone="error" title="登录失败">{error}</Notice></div> : null}
        <Field label="邮箱"><input className="input" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
        <Field label="密码"><input className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoFocus /></Field>
        <button className="btn primary" style={{ width: '100%', height: 40 }} disabled={busy}>{busy ? <Spinner /> : <ArrowRight size={16} />}{busy ? '正在登录' : '登录'}</button>
        <p className="faint" style={{ marginTop: 14 }}>使用你的登录邮箱和密码登录，可在「设置 → 账号与密码」中修改。</p>
      </form>
    </div>
  );
}
