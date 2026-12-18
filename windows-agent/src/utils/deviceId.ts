import machineId from 'node-machine-id';
import { config } from '../config';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const DEVICE_ID_FILE = path.join(os.homedir(), '.dayline', 'device-id');

export async function getDeviceId(): Promise<string> {
  // Try to read existing device ID
  try {
    if (fs.existsSync(DEVICE_ID_FILE)) {
      const deviceId = fs.readFileSync(DEVICE_ID_FILE, 'utf-8').trim();
      if (deviceId) return deviceId;
    }
  } catch {
    // Ignore errors
  }

  // Generate new device ID using machine-id
  try {
    const machineIdResult = await machineId.machineId();
    const deviceId = `dayline-${machineIdResult.substring(0, 16)}`;
    
    // Save for future use
    try {
      fs.mkdirSync(path.dirname(DEVICE_ID_FILE), { recursive: true });
      fs.writeFileSync(DEVICE_ID_FILE, deviceId);
    } catch {
      // Ignore save errors
    }
    
    return deviceId;
  } catch (error) {
    // Fallback: generate random ID
    const fallbackId = `dayline-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
    return fallbackId;
  }
}