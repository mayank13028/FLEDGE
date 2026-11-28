import { Component } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Button, Card } from "./ui";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error("ErrorBoundary caught:", error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-lg mx-auto px-4 py-12">
          <Card className="p-6 flex flex-col gap-4 border-risk-text/30 bg-risk-tint">
            <div className="flex items-center gap-2.5 text-risk-text">
              <AlertTriangle size={20} aria-hidden="true" />
              <h2 className="text-base font-semibold">Something went wrong</h2>
            </div>
            <p className="text-sm text-text break-words">{this.state.message}</p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="sm"
                onClick={() => window.location.reload()}
              >
                Reload page
              </Button>
              <Link to="/">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => this.setState({ hasError: false, message: "" })}
                >
                  Go home
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
