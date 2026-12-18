import mongoose, { Document, Schema } from 'mongoose';

export interface ISystemMetric extends Document {
  deviceId: string;
  timestamp: Date;
  cpu: {
    usage: number;
    cores: number;
    model: string;
    speed: number;
    temperatures?: number[];
  };
  memory: {
    total: number;
    used: number;
    free: number;
    active: number;
    available: number;
    swapTotal: number;
    swapUsed: number;
  };
  disks: Array<{
    device: string;
    mount: string;
    fstype: string;
    total: number;
    used: number;
    free: number;
    usedPercent: number;
  }>;
  network: {
    interfaces: Array<{
      name: string;
      ip4: string;
      ip6: string;
      mac: string;
      speed: number;
      rxBytes: number;
      txBytes: number;
      rxSec: number;
      txSec: number;
    }>;
  };
  battery?: {
    percentage: number;
    charging: boolean;
    timeRemaining?: number;
    capacity: number;
    cycleCount: number;
  };
  os: {
    platform: string;
    distro: string;
    release: string;
    kernel: string;
    arch: string;
    uptime: number;
    hostname: string;
  };
  processes: {
    total: number;
    running: number;
    sleeping: number;
    topCpu: Array<{ pid: number; name: string; cpu: number; mem: number }>;
    topMem: Array<{ pid: number; name: string; cpu: number; mem: number }>;
  };
  createdAt: Date;
}

const systemMetricSchema = new Schema<ISystemMetric>({
  deviceId: { type: String, required: true, index: true },
  timestamp: { type: Date, required: true, index: true },
  cpu: {
    usage: { type: Number, required: true, min: 0, max: 100 },
    cores: { type: Number, required: true, min: 1 },
    model: { type: String, required: true },
    speed: { type: Number, required: true, min: 0 },
    temperatures: [{ type: Number }],
  },
  memory: {
    total: { type: Number, required: true, min: 0 },
    used: { type: Number, required: true, min: 0 },
    free: { type: Number, required: true, min: 0 },
    active: { type: Number, required: true, min: 0 },
    available: { type: Number, required: true, min: 0 },
    swapTotal: { type: Number, default: 0, min: 0 },
    swapUsed: { type: Number, default: 0, min: 0 },
  },
  disks: [{
    device: { type: String, required: true },
    mount: { type: String, required: true },
    fstype: { type: String, required: true },
    total: { type: Number, required: true, min: 0 },
    used: { type: Number, required: true, min: 0 },
    free: { type: Number, required: true, min: 0 },
    usedPercent: { type: Number, required: true, min: 0, max: 100 },
  }],
  network: {
    interfaces: [{
      name: { type: String, required: true },
      ip4: { type: String },
      ip6: { type: String },
      mac: { type: String },
      speed: { type: Number, min: 0 },
      rxBytes: { type: Number, min: 0 },
      txBytes: { type: Number, min: 0 },
      rxSec: { type: Number, min: 0 },
      txSec: { type: Number, min: 0 },
    }],
  },
  battery: {
    percentage: { type: Number, min: 0, max: 100 },
    charging: { type: Boolean },
    timeRemaining: { type: Number, min: 0 },
    capacity: { type: Number, min: 0 },
    cycleCount: { type: Number, min: 0 },
  },
  os: {
    platform: { type: String, required: true },
    distro: { type: String, required: true },
    release: { type: String, required: true },
    kernel: { type: String, required: true },
    arch: { type: String, required: true },
    uptime: { type: Number, required: true, min: 0 },
    hostname: { type: String, required: true },
  },
  processes: {
    total: { type: Number, required: true, min: 0 },
    running: { type: Number, required: true, min: 0 },
    sleeping: { type: Number, required: true, min: 0 },
    topCpu: [{
      pid: { type: Number, required: true },
      name: { type: String, required: true },
      cpu: { type: Number, required: true, min: 0, max: 100 },
      mem: { type: Number, required: true, min: 0, max: 100 },
    }],
    topMem: [{
      pid: { type: Number, required: true },
      name: { type: String, required: true },
      cpu: { type: Number, required: true, min: 0, max: 100 },
      mem: { type: Number, required: true, min: 0, max: 100 },
    }],
  },
}, {
  timestamps: { createdAt: true, updatedAt: false },
});

systemMetricSchema.index({ deviceId: 1, timestamp: -1 });
systemMetricSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }); // 30 days TTL

export const SystemMetric = mongoose.model<ISystemMetric>('SystemMetric', systemMetricSchema);