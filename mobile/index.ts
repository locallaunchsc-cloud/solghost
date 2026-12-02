import "react-native-get-random-values";
import { Buffer } from "buffer";
import process from "process";

const root = globalThis as { Buffer?: typeof Buffer; process?: typeof process };
root.Buffer = Buffer;
root.process = process;

require("expo-router/entry");
