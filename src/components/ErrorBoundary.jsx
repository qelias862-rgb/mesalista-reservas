import { Component } from 'react';
import PropTypes from 'prop-types';
import { recordError } from '../monitoring/vitals';

/** Atrapa errores de renderizado, los registra en el monitoreo y ofrece reintentar. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    recordError(error, 'react');
  }

  reset() {
    this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="state state--error" role="alert">
        <h2>Algo salió mal</h2>
        <p>La pantalla tuvo un problema inesperado. Tus reservas no se perdieron.</p>
        <button type="button" className="btn btn--primary btn--md" onClick={this.reset}>Volver a intentar</button>
      </div>
    );
  }
}

ErrorBoundary.propTypes = { children: PropTypes.node.isRequired };
