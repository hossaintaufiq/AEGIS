/**
 * Central simulation clock. This is the ONLY place a timer is created.
 * Everything that animates over time subscribes here instead of calling setInterval.
 */
type Listener = () => void;

class SimulationEngine {
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<Listener>();
  private intervalMs = 1000;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.ensureRunning();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.halt();
    };
  }

  private ensureRunning() {
    if (this.timer !== null) return;
    this.timer = setInterval(() => {
      this.listeners.forEach((l) => l());
    }, this.intervalMs);
  }

  private halt() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const simulationEngine = new SimulationEngine();
