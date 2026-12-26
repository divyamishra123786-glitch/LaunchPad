import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleCopy = async () => {
    const { error } = this.state;
    const details = [
      `LaunchPad UI Error`,
      `URL: ${window.location.pathname}`,
      `Message: ${error?.message || 'Unknown error'}`,
      `Stack: ${error?.stack || '(no stack)'}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(details);
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2500);
    } catch {
      // Clipboard may be unavailable
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="page-container" style={{ maxWidth: '640px', paddingTop: '64px' }} role="alert">
        <h1 className="page-title">Something went wrong</h1>
        <p className="muted" style={{ marginTop: '8px' }}>
          An unexpected error occurred while rendering this view. Your saved data on the server is safe.
        </p>
        <div
          className="mono"
          style={{
            marginTop: '16px',
            padding: '12px',
            border: '1px solid var(--rule)',
            fontSize: '0.85rem',
            wordBreak: 'break-word',
          }}
        >
          {this.state.error?.message || 'Unexpected rendering error'}
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <button type="button" className="btn" onClick={this.handleCopy}>
            {this.state.copied ? 'Copied details' : 'Copy error details'}
          </button>
        </div>
      </div>
    );
  }
}
