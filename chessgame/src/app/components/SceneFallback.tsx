'use client';

import { Component, type ReactNode } from 'react';

export class SceneFallback extends Component<{
  children: ReactNode; message: string; action: string; onFallback: () => void;
}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p role="alert" className="text-muted">{this.props.message}</p>
        <button type="button" className="cg-button cg-button--primary" onClick={this.props.onFallback}>{this.props.action}</button>
      </div>;
    }
    return this.props.children;
  }
}
