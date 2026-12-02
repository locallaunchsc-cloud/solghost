import { PermissionsAndroid, Platform } from "react-native";
import SolGhostBle from "../modules/solghost-ble/src/SolGhostBleModule";

export async function ensureBlePermissions(): Promise<void> {
  if (Platform.OS !== "android") {
    throw new Error("This beta's Bluetooth mesh is Android-only.");
  }
  const permissions =
    typeof Platform.Version === "number" && Platform.Version >= 31
      ? [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
        ]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const results = await PermissionsAndroid.requestMultiple(permissions);
  const denied = Object.values(results).some((value) => value !== PermissionsAndroid.RESULTS.GRANTED);
  if (denied) {
    throw new Error("Bluetooth permission is required to pass a transaction to a nearby phone.");
  }
}

export async function advertisePacket(packet: string): Promise<void> {
  await ensureBlePermissions();
  await SolGhostBle.advertise(packet);
}

export async function stopAdvertising(): Promise<void> {
  await SolGhostBle.stop();
}

export async function scanPackets(timeoutMs = 8000): Promise<string[]> {
  await ensureBlePermissions();
  return SolGhostBle.scan(timeoutMs);
}

export function listenForPackets(onPacket: (packet: string) => void): () => void {
  const subscription = SolGhostBle.addListener("onPacket", (event) => {
    if (event.packet) onPacket(event.packet);
  });
  return () => subscription.remove();
}
