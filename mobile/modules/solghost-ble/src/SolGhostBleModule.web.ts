import { NativeModule, registerWebModule } from "expo";

class SolGhostBleModule extends NativeModule {
  async advertise(_payload: string): Promise<void> {
    throw new Error("Bluetooth is only available in the Android app.");
  }

  async stop(): Promise<void> {}

  async scan(_timeoutMs: number): Promise<string[]> {
    return [];
  }
}

export default registerWebModule(SolGhostBleModule, "SolGhostBle");
