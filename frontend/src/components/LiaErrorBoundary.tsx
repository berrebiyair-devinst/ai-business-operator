import { Component } from "react";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
  message: string;
};

export default class LiaErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "Erreur inconnue",
    };
  }

  componentDidCatch(error: Error) {
    console.error("Lia rendering error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          style={{
            padding: 24,
            background: "#fff",
            color: "#222",
            borderRadius: 12,
          }}
        >
          <h2>Lia a rencontré une erreur d'affichage</h2>
          <p>Le reste de l'application est préservé.</p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {this.state.message}
          </pre>
          <button
            type="button"
            onClick={() =>
              this.setState({ hasError: false, message: "" })
            }
          >
            Réessayer
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
