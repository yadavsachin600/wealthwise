import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const C = {
  bg: '#F7F8FA', surface: '#FFFFFF', border: '#E5E8EF',
  primary: '#2563EB', primaryLight: '#EFF4FF',
  text: '#0F172A', textMid: '#475569', textSoft: '#94A3B8',
  danger: '#DC2626', dangerLight: '#FEF2F2',
};
const FONT = "'Plus Jakarta Sans', -apple-system, sans-serif";

export default function Login() {
  const { login } = useAuth();
  const navigate   = useNavigate();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error: err } = await login(email, password);
    setLoading(false);
    if (err) { setError(err.message); return; }
    navigate('/');
  };

  return (
    <div style={{
      minHeight: '100vh', background: C.bg, display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      fontFamily: FONT,
    }}>
      <div style={{
        background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`,
        padding: '40px 36px', width: 380, boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
      }}>
        {/* Logo / title */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: C.primary, display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: 24, marginBottom: 12,
          }}>💰</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: C.text }}>WealthWise</div>
          <div style={{ fontSize: 13, color: C.textSoft, marginTop: 4 }}>
            Sign in to your account
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: C.textMid, marginBottom: 6 }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              style={{
                width: '100%', padding: '10px 12px', fontSize: 14,
                border: `1.5px solid ${C.border}`, borderRadius: 8,
                background: C.bg, color: C.text, outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: C.textMid, marginBottom: 6 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{
                width: '100%', padding: '10px 12px', fontSize: 14,
                border: `1.5px solid ${C.border}`, borderRadius: 8,
                background: C.bg, color: C.text, outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {error && (
            <div style={{
              background: C.dangerLight, border: `1px solid ${C.danger}20`,
              borderRadius: 8, padding: '10px 12px', fontSize: 13,
              color: C.danger, marginBottom: 16,
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%', padding: '11px 0', fontSize: 14, fontWeight: 600,
              background: loading ? C.textSoft : C.primary, color: '#fff',
              border: 'none', borderRadius: 8, cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div style={{ marginTop: 24, fontSize: 12, color: C.textSoft, textAlign: 'center', lineHeight: 1.6 }}>
          Don't have an account? Ask your household admin to create one for you in the Supabase dashboard.
        </div>
      </div>
    </div>
  );
}
