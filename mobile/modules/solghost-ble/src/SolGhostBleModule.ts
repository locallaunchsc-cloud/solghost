import { NativeModule, requireNativeModule } from "expo";

export type SolGhostBleEvents = {
  onPacket: (event: { packet: string }) => void;
};

declare class SolGhostBleModule extends NativeModule<SolGhostBleEvents> {
  advertise(payload: string): Promise<void>;
  stop(): Promise<void>;
  scan(timeoutMs: number): Promise<string[]>;
}

export default requireNativeModule<SolGhostBleModule>("SolGhostBle");
