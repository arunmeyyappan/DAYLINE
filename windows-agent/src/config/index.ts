import dotenv from 'dotenv';
dotenv.config();

export const config = {
  backendUrl: process.env.BACKEND_URL || 'http://localhost:4000',
  wsUrl: process.env.WS_URL || 'http://localhost:4000',
  deviceName: process.env.DEVICE_NAME || 'Windows PC',
  metricsInterval: parseInt(process.env.METRICS_INTERVAL || '5000', 10),
  heartbeatInterval: parseInt(process.env.HEARTBEAT_INTERVAL || '30000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',
};