import { Loader } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Leva } from "leva";
import React from "react";
import { Experience } from "./components/Experience";
import { UI } from "./components/UI";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error("App crashed:", error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#1a1a2e", color: "#fff", fontFamily: "monospace", padding: "2rem", zIndex: 9999 }}>
          <div style={{ maxWidth: 600, textAlign: "center" }}>
            <h2 style={{ color: "#ff6b6b", fontSize: "1.5rem", marginBottom: "1rem" }}>⚠️ App Error</h2>
            <pre style={{ background: "#0d0d1a", padding: "1rem", borderRadius: "8px", textAlign: "left", whiteSpace: "pre-wrap", color: "#ff9f9f", fontSize: "0.85rem" }}>
              {this.state.error?.toString()}
            </pre>
            <button onClick={() => window.location.reload()} style={{ marginTop: "1rem", padding: "0.5rem 1.5rem", background: "#ffcc7e", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <ErrorBoundary>
      <Loader />
      <Leva hidden />
      <UI />
      <Canvas shadows camera={{ position: [0, 0, 1], fov: 30 }}>
        <Experience />
      </Canvas>
    </ErrorBoundary>
  );
}

export default App;
