import { io, Socket } from 'socket.io-client';
import axios from 'axios';
import { config } from './config';
import { logger } from './utils/logger';
import { getDeviceId } from './utils/deviceId';
import { collectSystemMetrics } from './collectors/systemMetrics';
import { SystemMetrics, PCAction } from '@dayline/shared';

class DaylineAgent {
  private socket: Socket | null = null;
  private metricsInterval: NodeJS.Timeout | null = null;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private isShuttingDown = false;
  private deviceId: string = '';
  private authToken: string = '';
  private pendingActions = new Map<string, { resolve: (value: any) => void; reject: (error: Error) => void; timeout: NodeJS.Timeout }>();

  async start() {
    logger.info('Starting DAYLINE Windows Agent...');
    logger.info(`Device name: ${config.deviceName}`);
    logger.info(`Backend URL: ${config.backendUrl}`);

    try {
      this.deviceId = await getDeviceId();
      logger.info(`Device ID: ${this.deviceId}`);

      // Register device with backend
      await this.registerDevice();

      // Connect to WebSocket
      await this.connectWebSocket();

      // Start metric collection
      this.startMetricsCollection();

      // Start heartbeat
      this.startHeartbeat();

      // Handle graceful shutdown
      this.setupShutdownHandlers();

      logger.info('DAYLINE Windows Agent started successfully');
    } catch (error) {
      logger.error('Failed to start agent:', error);
      process.exit(1);
    }
  }

  private async registerDevice() {
    try {
      // First, try to get a token by pairing
      // In a real implementation, this would involve a pairing flow
      // For now, we'll use a simple device registration
      
      const response = await axios.post(`${config.backendUrl}/api/auth/device/register`, {
        deviceId: this.deviceId,
        type: 'windows',
        name: config.deviceName,
      }, {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });

      if (response.data.success) {
        // Store token for future connections
        logger.info('Device registered successfully');
      } else {
        logger.warn('Device registration failed:', response.data.error);
      }
    } catch (error) {
      logger.warn('Device registration error (may be expected if not paired yet):', error);
    }
  }

  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = io(config.wsUrl, {
        auth: { token: this.authToken },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
        timeout: 20000,
      });

      this.socket.on('connect', () => {
        logger.info(`WebSocket connected: ${this.socket?.id}`);
        this.reconnectAttempts = 0;
        
        // Register device
        this.socket?.emit('device:register', {
          deviceId: this.deviceId,
          type: 'windows',
          name: config.deviceName,
        });
        
        resolve();
      });

      this.socket.on('disconnect', (reason) => {
        logger.warn(`WebSocket disconnected: ${reason}`);
      });

      this.socket.on('connect_error', (error) => {
        logger.error(`WebSocket connection error: ${error.message}`);
        this.reconnectAttempts++;
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          reject(new Error(`Failed to connect after ${this.maxReconnectAttempts} attempts`));
        }
      });

      this.socket.on('reconnect_attempt', (attemptNumber) => {
        logger.info(`Reconnection attempt: ${attemptNumber}`);
      });

      this.socket.on('reconnect', (attemptNumber) => {
        logger.info(`Reconnected after ${attemptNumber} attempts`);
        this.reconnectAttempts = 0;
      });

      // Handle PC actions from dashboard
      this.socket.on('pc:action-request', (data: { actionId: string; payload: Record<string, unknown>; requestId: string }) => {
        this.handleActionRequest(data);
      });

      // Handle metrics requests
      this.socket.on('pc:request-metrics', async () => {
        await this.sendMetrics();
      });

      // Handle errors
      this.socket.on('error', (error: { code: string; message: string }) => {
        logger.error(`Socket error: ${error.code} - ${error.message}`);
      });
    });
  }

  private async handleActionRequest(data: { actionId: string; payload: Record<string, unknown>; requestId: string }) {
    logger.info(`Received action request: ${data.actionId}`);
    
    try {
      let result: any;
      
      // Handle different action types
      switch (data.actionId) {
        case 'open_app':
          result = await this.executeOpenApp(data.payload);
          break;
        case 'open_url':
          result = await this.executeOpenUrl(data.payload);
          break;
        case 'notify':
          result = await this.executeNotify(data.payload);
          break;
        default:
          throw new Error(`Unknown action: ${data.actionId}`);
      }
      
      // Send response
      this.socket?.emit('pc:action-response', {
        actionId: data.actionId,
        success: true,
        result,
        requestId: data.requestId,
      });
    } catch (error) {
      logger.error(`Action failed: ${data.actionId}`, error);
      this.socket?.emit('pc:action-response', {
        actionId: data.actionId,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        requestId: data.requestId,
      });
    }
  }

  private async executeOpenApp(payload: Record<string, unknown>): Promise<any> {
    const { app } = payload as { app: string };
    
    const apps: Record<string, string> = {
      'code': 'code',
      'terminal': 'wt',
      'powershell': 'powershell',
      'cmd': 'cmd',
      'explorer': 'explorer',
      'notepad': 'notepad',
      'calc': 'calc',
    };
    
    const command = apps[app] || app;
    
    const { spawn } = await import('child_process');
    return new Promise((resolve, reject) => {
      const child = spawn(command, [], { detached: true, stdio: 'ignore' });
      child.unref();
      child.on('error', reject);
      child.on('spawn', () => resolve({ success: true, app: command }));
    });
  }

  private async executeOpenUrl(payload: Record<string, unknown>): Promise<any> {
    const { url } = payload as { url: string };
    
    const { spawn } = await import('child_process');
    const command = process.platform === 'win32' ? 'start' : 'xdg-open';
    const args = process.platform === 'win32' ? ['', url] : [url];
    
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, { detached: true, stdio: 'ignore', shell: true });
      child.unref();
      child.on('error', reject);
      child.on('spawn', () => resolve({ success: true, url }));
    });
  }

  private async executeNotify(payload: Record<string, unknown>): Promise<any> {
    const { title, message } = payload as { title: string; message: string };
    
    // Use Windows toast notification
    const { spawn } = await import('child_process');
    const psScript = `
      [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
      $template = [Windows.UI.Notifications.ToastTemplateType]::ToastText02
      $xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent($template)
      $text = $xml.GetElementsByTagName("text")
      $text.Item(0).AppendChild($xml.CreateTextNode("${title.replace(/"/g, '\\"')}")) | Out-Null
      $text.Item(1).AppendChild($xml.CreateTextNode("${message.replace(/"/g, '\\"')}")) | Out-Null
      $toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
      [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier("DAYLINE").Show($toast)
    `;
    
    return new Promise((resolve, reject) => {
      const child = spawn('powershell', ['-Command', psScript], { stdio: 'ignore' });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolve({ success: true });
        else reject(new Error(`Notification failed with code ${code}`));
      });
    });
  }

  private async sendMetrics() {
    try {
      const metrics = await collectSystemMetrics();
      
      this.socket?.emit('system:metrics', {
        deviceId: this.deviceId,
        ...metrics,
      });
    } catch (error) {
      logger.error('Failed to collect/send metrics:', error);
    }
  }

  private startMetricsCollection() {
    this.metricsInterval = setInterval(() => {
      this.sendMetrics();
    }, config.metricsInterval);
    
    // Send initial metrics
    this.sendMetrics();
  }

  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      this.socket?.emit('system:heartbeat', { deviceId: this.deviceId });
    }, config.heartbeatInterval);
    
    // Send initial heartbeat
    this.socket?.emit('system:heartbeat', { deviceId: this.deviceId });
  }

  private setupShutdownHandlers() {
    const shutdown = async (signal: string) => {
      logger.info(`${signal} received, shutting down...`);
      this.isShuttingDown = true;
      
      if (this.metricsInterval) clearInterval(this.metricsInterval);
      if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
      
      // Notify server we're going offline
      try {
        await axios.post(`${config.backendUrl}/api/auth/device/offline`, {
          deviceId: this.deviceId,
        }, { timeout: 5000 });
      } catch {
        // Ignore
      }
      
      if (this.socket) {
        this.socket.disconnect();
      }
      
      logger.info('Agent stopped');
      process.exit(0);
    };
    
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    
    // Windows specific
    if (process.platform === 'win32') {
      const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
      rl.on('SIGINT', () => shutdown('SIGINT'));
    }
  }
}

// Start the agent
const agent = new DaylineAgent();
agent.start().catch(error => {
  logger.error('Fatal error:', error);
  process.exit(1);
});