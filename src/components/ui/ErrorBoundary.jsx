import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';
import { C, FONT } from '../../utils/constants';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300, gap: 12, padding: 40, textAlign: 'center' }}>
          <AlertTriangle size={36} color={C.danger} />
          <div style={{ fontFamily: FONT, fontSize: 16, fontWeight: 600, color: C.text }}>Something went wrong</div>
          <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, maxWidth: 420 }}>
            {this.state.error?.message || 'An unexpected error occurred on this page.'}
          </div>
          <button
            onClick={() => this.setState({ error: null })}
            style={{ fontFamily: FONT, background: C.primary, color: '#fff', border: 'none', borderRadius: 8, padding: '8px 20px', fontSize: 14, fontWeight: 500, cursor: 'pointer', marginTop: 8 }}
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
