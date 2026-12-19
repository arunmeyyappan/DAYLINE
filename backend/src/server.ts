import http from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { config } from './config';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { logger } from './utils/logger';
import { User, Device, Task, CalendarEvent, FocusSession, Notification, SystemMetric } from './models';
import { JWTPayload } from '@dayline/shared';
import jwt from 'jsonwebtoken';

const app = createApp();
const server = http.createServer(app);

// Socket.IO setup
const io = new SocketIOServer(server, {
  cors: {
    origin: config.cors.origin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Socket authentication middleware
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
    if (decoded.type !== 'access') {
      return next(new Error('Invalid token type'));
    }
    
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return next(new Error('User not found or inactive'));
    }
    
    (socket as any).userId = user._id.toString();
    (socket as any).user = user;
    (socket as any).deviceId = decoded.deviceId;
    
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return next(new Error('Token expired'));
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new Error('Invalid token'));
    }
    return next(new Error('Authentication failed'));
  }
});

// Connected devices tracking
const connectedDevices = new Map<string, Set<string>>(); // userId -> Set of socket IDs
const deviceSockets = new Map<string, { userId: string; deviceId: string; socketId: string }>(); // socketId -> device info

io.on('connection', (socket: Socket) => {
  const userId = (socket as any).userId;
  const deviceId = (socket as any).deviceId;
  const socketId = socket.id;
  
  logger.info(`Socket connected: ${socketId} (user: ${userId}, device: ${deviceId})`);
  
  // Track connection
  if (!connectedDevices.has(userId)) {
    connectedDevices.set(userId, new Set());
  }
  connectedDevices.get(userId)!.add(socketId);
  
  deviceSockets.set(socketId, { userId, deviceId, socketId });
  
  // Join user's room for targeted messages
  socket.join(`user:${userId}`);
  
  // Join device room
  socket.join(`device:${deviceId}`);
  
  // Notify other devices of this user
  socket.to(`user:${userId}`).emit('device:connected', { deviceId, userId });
  
  // Device registration
  socket.on('device:register', async (data: { deviceId: string; type: string; name: string }) => {
    try {
      const device = await Device.findOneAndUpdate(
        { userId: new mongoose.Types.ObjectId(userId), deviceId: data.deviceId },
        {
          userId: new mongoose.Types.ObjectId(userId),
          deviceId: data.deviceId,
          type: data.type,
          name: data.name,
          isOnline: true,
          lastSeenAt: new Date(),
        },
        { upsert: true, new: true }
      );
      
      logger.info(`Device registered: ${device.deviceId} (${device.type})`);
      socket.emit('device:registered', { success: true, deviceId: device.deviceId });
    } catch (error) {
      logger.error('Device registration failed:', error);
      socket.emit('device:registered', { success: false, error: 'Registration failed' });
    }
  });
  
  // Focus events
  socket.on('focus:start', async (data: { type: string; taskId?: string; projectId?: string }) => {
    try {
      const session = await FocusSession.create({
        userId: new mongoose.Types.ObjectId(userId),
        type: data.type,
        status: 'running',
        plannedDuration: data.type === 'focus' ? 25 : data.type === 'short_break' ? 5 : 15,
        startedAt: new Date(),
        taskId: data.taskId ? new mongoose.Types.ObjectId(data.taskId) : undefined,
        projectId: data.projectId ? new mongoose.Types.ObjectId(data.projectId) : undefined,
      });
      
      // Broadcast to user's other devices
      socket.to(`user:${userId}`).emit('focus:started', session);
      
      // Also emit to all user sockets for sync
      io.to(`user:${userId}`).emit('focus:started', session);
    } catch (error) {
      logger.error('Focus start failed:', error);
      socket.emit('error', { code: 'FOCUS_START_FAILED', message: 'Failed to start focus session' });
    }
  });
  
  socket.on('focus:pause', async (data: { sessionId: string }) => {
    try {
      const session = await FocusSession.findOneAndUpdate(
        { _id: data.sessionId, userId: new mongoose.Types.ObjectId(userId), status: 'running' },
        { status: 'paused', pausedAt: new Date() },
        { new: true }
      );
      
      if (session) {
        io.to(`user:${userId}`).emit('focus:paused', { sessionId: session._id, userId });
      }
    } catch (error) {
      logger.error('Focus pause failed:', error);
    }
  });
  
  socket.on('focus:resume', async (data: { sessionId: string }) => {
    try {
      const existingSession = await FocusSession.findOne({ _id: data.sessionId, userId: new mongoose.Types.ObjectId(userId), status: 'paused' });
      if (!existingSession || !existingSession.pausedAt) return;
      
      const pausedDuration = Date.now() - new Date(existingSession.pausedAt).getTime();
      const session = await FocusSession.findOneAndUpdate(
        { _id: data.sessionId, userId: new mongoose.Types.ObjectId(userId), status: 'paused' },
        { 
          status: 'running', 
          pausedAt: null,
          $inc: { totalPausedDuration: pausedDuration }
        },
        { new: true }
      );
      
      if (session) {
        io.to(`user:${userId}`).emit('focus:resumed', { sessionId: session._id, userId });
      }
    } catch (error) {
      logger.error('Focus resume failed:', error);
    }
  });
  
  socket.on('focus:complete', async (data: { sessionId: string; notes?: string }) => {
    try {
      const existingSession = await FocusSession.findOne({ _id: data.sessionId, userId: new mongoose.Types.ObjectId(userId), status: { $in: ['running', 'paused'] } });
      if (!existingSession) return;
      
      const actualDuration = Math.floor((Date.now() - new Date(existingSession.startedAt).getTime() - existingSession.totalPausedDuration) / 60000);
      const session = await FocusSession.findOneAndUpdate(
        { _id: data.sessionId, userId: new mongoose.Types.ObjectId(userId), status: { $in: ['running', 'paused'] } },
        { 
          status: 'completed', 
          endedAt: new Date(),
          actualDuration,
          notes: data.notes,
        },
        { new: true }
      );
      
      if (session) {
        io.to(`user:${userId}`).emit('focus:completed', session);
      }
    } catch (error) {
      logger.error('Focus complete failed:', error);
    }
  });
  
  // PC Actions
  socket.on('pc:action-execute', (data: { actionId: string; payload: Record<string, unknown> }) => {
    // Forward to the target PC device
    io.to(`device:${data.actionId}`).emit('pc:action-request', {
      actionId: data.actionId,
      payload: data.payload,
      requestId: `${socketId}-${Date.now()}`,
    });
  });
  
  socket.on('pc:action-response', (data: { actionId: string; success: boolean; result?: unknown; error?: string }) => {
    // Forward response back to requesting device
    socket.to(`user:${userId}`).emit('pc:action-response', data);
  });
  
  socket.on('pc:request-metrics', (data: { deviceId: string }) => {
    // Forward metrics request to PC
    io.to(`device:${data.deviceId}`).emit('pc:request-metrics', { deviceId: data.deviceId });
  });
  
  // System metrics from PC
  socket.on('system:metrics', async (metrics: any) => {
    try {
      // Validate device owns this socket
      const deviceInfo = deviceSockets.get(socketId);
      if (!deviceInfo || deviceInfo.deviceId !== metrics.deviceId) {
        return;
      }
      
      // Save metrics to database
      await SystemMetric.create({
        deviceId: metrics.deviceId,
        timestamp: new Date(metrics.timestamp),
        cpu: metrics.cpu,
        memory: metrics.memory,
        disks: metrics.disks,
        network: metrics.network,
        battery: metrics.battery,
        os: metrics.os,
        processes: metrics.processes,
      });
      
      // Update device last seen
      await Device.findOneAndUpdate(
        { deviceId: metrics.deviceId },
        { lastSeenAt: new Date(), isOnline: true }
      );
      
      // Broadcast to user's devices
      io.to(`user:${userId}`).emit('system:metrics', metrics);
    } catch (error) {
      logger.error('Failed to save metrics:', error);
    }
  });
  
  socket.on('system:heartbeat', async (data: { deviceId: string }) => {
    try {
      await Device.findOneAndUpdate(
        { deviceId: data.deviceId },
        { lastSeenAt: new Date(), isOnline: true }
      );
      
      io.to(`user:${userId}`).emit('system:heartbeat', { deviceId: data.deviceId, timestamp: new Date() });
    } catch (error) {
      logger.error('Heartbeat failed:', error);
    }
  });
  
  // Subscriptions
  socket.on('subscribe', (data: { channels: string[] }) => {
    data.channels.forEach(channel => socket.join(channel));
  });
  
  socket.on('unsubscribe', (data: { channels: string[] }) => {
    data.channels.forEach(channel => socket.leave(channel));
  });
  
  // Disconnect handling
  socket.on('disconnect', async (reason) => {
    logger.info(`Socket disconnected: ${socketId} (reason: ${reason})`);
    
    const userDeviceSet = connectedDevices.get(userId);
    if (userDeviceSet) {
      userDeviceSet.delete(socketId);
      if (userDeviceSet.size === 0) {
        connectedDevices.delete(userId);
      }
    }
    
    const deviceInfo = deviceSockets.get(socketId);
    if (deviceInfo) {
      deviceSockets.delete(socketId);
      
      // Check if this was the last socket for this device
      const hasOtherSockets = Array.from(deviceSockets.values()).some(d => d.deviceId === deviceInfo.deviceId);
      if (!hasOtherSockets) {
        await Device.findOneAndUpdate(
          { deviceId: deviceInfo.deviceId },
          { isOnline: false }
        ).catch(err => logger.error('Failed to update device offline:', err));
        
        io.to(`user:${userId}`).emit('device:disconnected', { deviceId: deviceInfo.deviceId, userId });
      }
    }
  });
});

// Helper function to emit to user
export const emitToUser = (userId: string, event: string, data: any) => {
  io.to(`user:${userId}`).emit(event, data);
};

// Helper function to emit to device
export const emitToDevice = (deviceId: string, event: string, data: any) => {
  io.to(`device:${deviceId}`).emit(event, data);
};

// Import mongoose for ObjectId
import mongoose from 'mongoose';

// Start server
const startServer = async () => {
  try {
    await connectDatabase();
    
    server.listen(config.port, config.host, () => {
      logger.info(`Server running on http://${config.host}:${config.port}`);
      logger.info(`WebSocket server running on ws://${config.host}:${config.port}`);
      logger.info(`Environment: ${config.env}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
const shutdown = async (signal: string) => {
  logger.info(`${signal} received, shutting down gracefully...`);
  
  server.close(async () => {
    await disconnectDatabase();
    logger.info('Server closed');
    process.exit(0);
  });
  
  // Force close after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer();