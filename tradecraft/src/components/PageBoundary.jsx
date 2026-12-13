import { Component } from 'react'

export default class PageBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <section className="page-content" role="alert">
        <h1>This page could not load</h1>
        <p>Try reloading the app. If it still fails, return to the home page.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload app</button>
        {' '}<a href="/">Return home</a>
      </section>
    )
  }
}
