import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Monitor, Cpu, HardDrive, Wifi, Battery, Thermometer, 
  Activity, RefreshCw, AlertTriangle, CheckCircle2, XCircle,
  ExternalLink, Maximize2, Minimize2, Settings, Zap,
  TrendingUp, TrendingDown, Minus, Plus
} from 'lucide-react';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { cn } from '../../utils/cn';
import { formatDuration, formatRelativeTime } from '../../utils/date';
import { btn, btnPrimary, btnSecondary, btnGhost, btnSm, btnIcon, card, badge, badgeSuccess, badgeWarning, badgeDanger, badgeNeutral, section, pageTitle, pageSubtitle, animateIn } from '../../components/ui/styles';
import { SystemMetrics, PCStatus, PCAction } from '@dayline/shared';
import { useSocket } from '../../services/socket';

// Demo data
const demoPCStatus: PCStatus = {
  deviceId: 'pc-1',
  name: 'Arun\'s Desktop',
  isOnline: true,
  lastHeartbeat: new Date(),
  agentVersion: '1.0.0',
  capabilities: ['open_app', 'notify', 'system_info', 'open_url'],
  metrics: {
    timestamp: new Date(),
    cpu: { usage: 23, cores: 12, model: 'AMD Ryzen 9 7900X', speed: 4700, temperatures: [42, 45, 41, 44, 43, 46, 40, 42, 41, 43, 44, 42] },
    memory: { total: 32 * 1024 ** 3, used: 14 * 1024 ** 3, free: 18 * 1024 ** 3, active: 12 * 1024 ** 3, available: 20 * 1024 ** 3, swapTotal: 0, swapUsed: 0 },
    disks: [
      { device: 'C:', mount: 'C:\\', fstype: 'NTFS', total: 1000 * 1024 ** 3, used: 650 * 1024 ** 3, free: 350 * 1024 ** 3, usedPercent: 65 },
      { device: 'D:', mount: 'D:\\', fstype: 'NTFS', total: 2000 * 1024 ** 3, used: 500 * 1024 ** 3, free: 1500 * 1024 ** 3, usedPercent: 25 },
    ],
    network: { 
      interfaces: [
        { name: 'Ethernet', ip4: '192.168.1.50', ip6: '', mac: '00:11:22:33:44:55', speed: 1000, rxBytes: 1024 ** 3, txBytes: 512 * 1024 ** 2, rxSec: 2.5 * 1024 ** 2, txSec: 1.2 * 1024 ** 2 },
      ] 
    },
    battery: { percentage: 100, charging: true, timeRemaining: null, capacity: 0, cycleCount: 0 },
    os: { platform: 'win32', distro: 'Windows 11 Pro', release: '23H2', kernel: '10.0.22631', arch: 'x64', uptime: 86400 * 5, hostname: 'DESKTOP-ABC123' },
    processes: { 
      total: 245, 
      running: 3, 
      sleeping: 242, 
      topCpu: [
        { pid: 1234, name: 'chrome.exe', cpu: 12.5, mem: 8.2 },
        { pid: 5678, name: 'code.exe', cpu: 8.3, mem: 12.1 },
        { pid: 9012, name: 'node.exe', cpu: 4.2, mem: 3.5 },
      ],
      topMem: [
        { pid: 5678, name: 'code.exe', cpu: 8.3, mem: 12.1 },
        { pid: 1234, name: 'chrome.exe', cpu: 12.5, mem: 8.2 },
        { pid: 3456, name: 'docker.exe', cpu: 2.1, mem: 6.8 },
      ],
    },
  },
};

const demoActions: PCAction[] = [
  { id: '1', type: 'open_app', label: 'VS Code', description: 'Open Visual Studio Code', icon: 'code', payload: { app: 'code' }, requiresConfirmation: false },
  { id: '2', type: 'open_app', label: 'Terminal', description: 'Open Windows Terminal', icon: 'terminal', payload: { app: 'wt' }, requiresConfirmation: false },
  { id: '3', type: 'open_url', label: 'GitHub', description: 'Open GitHub in browser', icon: 'github', payload: { url: 'https://github.com' }, requiresConfirmation: false },
  { id: '4', type: 'open_url', label: 'DAYLINE Dashboard', description: 'Open DAYLINE web dashboard', icon: 'monitor', payload: { url: 'http://localhost:3000' }, requiresConfirmation: false },
  { id: '5', type: 'notify', label: 'Test Notification', description: 'Send test notification to PC', icon: 'bell', payload: { title: 'DAYLINE', message: 'Test from phone' }, requiresConfirmation: true },
];

const metricRanges = ['1h', '6h', '24h', '7d', '30d'] as const;
type MetricRange = typeof metricRanges[number];

// Generate mock historical data
const generateHistoryData = (range: MetricRange, metric: 'cpu' | 'memory' | 'network') => {
  const points = range === '1h' ? 60 : range === '6h' ? 72 : range === '24h' ? 96 : range === '7d' ? 168 : 720;
  const interval = range === '1h' ? 60000 : range === '6h' ? 300000 : range === '24h' ? 900000 : range === '7d' ? 3600000 : 3600000;
  const now = Date.now();
  
  return Array.from({ length: points }, (_, i) => {
    const time = now - (points - i) * interval;
    let value = 0;
    
    if (metric === 'cpu') {
      value = 15 + Math.random() * 30 + Math.sin(i * 0.3) * 10;
    } else if (metric === 'memory') {
      value = 40 + Math.random() * 15 + Math.sin(i * 0.1) * 5;
    } else {
      value = Math.random() * 100;
    }
    
    return { time, value: Math.max(0, Math.min(100, value)) };
  });
};

export function PCControlPage() {
  const [selectedRange, setSelectedRange] = useState<MetricRange>('1h');
  const [showActions, setShowActions] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { socket, isConnected } = useSocket();
  const [pcStatus, setPcStatus] = useState<PCStatus>(demoPCStatus);
  const [metricsHistory, setMetricsHistory] = useState<Record<string, Array<{ time: number; value: number }>>>({});

  // Initialize metrics history
  useEffect(() => {
    setMetricsHistory({
      cpu: generateHistoryData(selectedRange, 'cpu'),
      memory: generateHistoryData(selectedRange, 'memory'),
      networkRx: generateHistoryData(selectedRange, 'network'),
      networkTx: generateHistoryData(selectedRange, 'network'),
    });
  }, [selectedRange]);

  // Listen for real-time metrics
  useEffect(() => {
    if (!socket) return;
    
    const handleMetrics = (data: SystemMetrics) => {
      setPcStatus(prev => prev.metrics ? { ...prev, metrics: data, lastHeartbeat: new Date() } : prev);
      
      // Update history
      setMetricsHistory(prev => ({
        ...prev,
        cpu: [...prev.cpu.slice(-119), { time: Date.now(), value: data.cpu.usage }],
        memory: [...prev.memory.slice(-119), { time: Date.now(), value: (data.memory.used / data.memory.total) * 100 }],
        networkRx: [...prev.networkRx.slice(-119), { time: Date.now(), value: data.network.interfaces[0]?.rxSec / 1024 ** 2 || 0 }],
        networkTx: [...prev.networkTx.slice(-119), { time: Date.now(), value: data.network.interfaces[0]?.txSec / 1024 ** 2 || 0 }],
      }));
    };

    socket.on('system:metrics', handleMetrics);
    
    // Request initial metrics
    socket.emit('pc:request-metrics', { deviceId: 'pc-1' });
    
    return () => {
      socket.off('system:metrics', handleMetrics);
    };
  }, [socket]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    socket?.emit('pc:request-metrics', { deviceId: 'pc-1' });
    // Simulate refresh
    await new Promise(r => setTimeout(r, 1000));
    setIsRefreshing(false);
  };

  const handleAction = async (action: PCAction) => {
    if (action.requiresConfirmation) {
      if (!window.confirm(`Execute "${action.label}" on ${pcStatus.name}?`)) return;
    }
    
    socket?.emit('pc:action-execute', { actionId: action.id, payload: action.payload });
    toast.success(`Action "${action.label}" sent`);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatSpeed = (bytesPerSec: number) => {
    return formatBytes(bytesPerSec) + '/s';
  };

  const metrics = pcStatus.metrics;
  const cpuUsage = metrics?.cpu.usage || 0;
  const memUsage = metrics ? (metrics.memory.used / metrics.memory.total) * 100 : 0;
  const diskUsage = metrics?.disks[0]?.usedPercent || 0;
  const netRx = metrics?.network.interfaces[0]?.rxSec || 0;
  const netTx = metrics?.network.interfaces[0]?.txSec || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={pageTitle}>PC Control Center</h1>
          <p className={pageSubtitle}>Monitor and control your Windows PC</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg', isConnected ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
            <span className={cn('w-2 h-2 rounded-full', isConnected ? 'bg-success' : 'bg-danger')} />
            <span className="text-body-sm font-medium">{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
          <button onClick={handleRefresh} disabled={isRefreshing} className={cn(btn, btnGhost, btnIcon)}>
            <RefreshCw className={cn('w-5 h-5', isRefreshing && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Connection Status Card */}
      <div className={cn(card, 'p-5', animateIn)}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={cn('w-14 h-14 rounded-xl flex items-center justify-center', 'bg-accent-primary/10')}>
              <Monitor className="w-7 h-7 text-accent-primary" />
            </div>
            <div>
              <h3 className="text-heading-md font-semibold text-text-primary">{pcStatus.name}</h3>
              <div className="flex items-center gap-3 mt-1 text-body-sm text-text-secondary">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className={cn('w-4 h-4', pcStatus.isOnline ? 'text-success' : 'text-danger')} />
                  {pcStatus.isOnline ? 'Online' : 'Offline'}
                </span>
                <span className="flex items-center gap-1">
                  <Cpu className="w-4 h-4" />
                  {pcStatus.metrics?.cpu.cores} cores
                </span>
                <span className="flex items-center gap-1">
                  <Activity className="w-4 h-4" />
                  Uptime: {formatDuration(Math.floor((pcStatus.metrics?.os.uptime || 0) / 60))}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-caption text-text-secondary">Agent Version</p>
              <p className="text-body font-mono text-text-primary">{pcStatus.agentVersion}</p>
            </div>
            <div className="text-right">
              <p className="text-caption text-text-secondary">Last Heartbeat</p>
              <p className="text-body font-mono text-text-primary">{formatRelativeTime(pcStatus.lastHeartbeat)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* System Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="CPU Usage"
          icon={Cpu}
          value={`${cpuUsage.toFixed(1)}%`}
          color="accent-primary"
          progress={cpuUsage / 100}
          trend={cpuUsage > 70 ? 'up' : cpuUsage < 20 ? 'down' : 'neutral'}
          subtitle={metrics?.cpu.model}
        />
        <MetricCard
          title="Memory"
          icon={HardDrive}
          value={`${memUsage.toFixed(1)}%`}
          color="success"
          progress={memUsage / 100}
          subtitle={`${formatBytes(metrics?.memory.used || 0)} / ${formatBytes(metrics?.memory.total || 0)}`}
        />
        <MetricCard
          title="Disk (C:)"
          icon={HardDrive}
          value={`${diskUsage.toFixed(1)}%`}
          color="warning"
          progress={diskUsage / 100}
          subtitle={`${formatBytes(metrics?.disks[0]?.used || 0)} / ${formatBytes(metrics?.disks[0]?.total || 0)}`}
        />
        <MetricCard
          title="Network"
          icon={Wifi}
          value={`${formatSpeed(netRx + netTx)}`}
          color="accent-secondary"
          subtitle={`↓ ${formatSpeed(netRx)} ↑ ${formatSpeed(netTx)}`}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="CPU Usage" subtitle={`${selectedRange} history`}>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={metricsHistory.cpu}>
              <defs>
                <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-accent-primary)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--color-accent-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="time" type="number" tickFormatter={t => formatTime(t)} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
              <Tooltip 
                contentStyle={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px' }}
                formatter={(value: number) => [`${value.toFixed(1)}%`, 'CPU Usage']}
              />
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke="var(--color-accent-primary)" 
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#cpuGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Memory Usage" subtitle={`${selectedRange} history`}>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={metricsHistory.memory}>
              <defs>
                <linearGradient id="memGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="time" type="number" tickFormatter={t => formatTime(t)} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
              <Tooltip 
                contentStyle={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px' }}
                formatter={(value: number) => [`${value.toFixed(1)}%`, 'Memory Usage']}
              />
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke="var(--color-success)" 
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#memGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Network Traffic" subtitle={`${selectedRange} history`}>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={metricsHistory.networkRx.map((d, i) => ({ ...d, rx: d.value, tx: metricsHistory.networkTx[i]?.value || 0 }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="time" type="number" tickFormatter={t => formatTime(t)} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
              <Tooltip 
                contentStyle={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px' }}
                formatter={(value: number, name: string) => [`${formatSpeed(value)}`, name === 'rx' ? 'Download' : 'Upload']}
              />
              <Line type="monotone" dataKey="rx" stroke="var(--color-accent-primary)" strokeWidth={2} dot={false} name="Download" />
              <Line type="monotone" dataKey="tx" stroke="var(--color-warning)" strokeWidth={2} dot={false} name="Upload" />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Disk Usage" subtitle="Storage breakdown">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={metrics?.disks.map((d, i) => ({
                  name: d.mount,
                  value: d.usedPercent,
                  used: d.used,
                  free: d.free,
                })) || []}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                labelLine={false}
              >
                {metrics?.disks.map((_, i) => (
                  <Cell key={i} fill={['var(--color-accent-primary)', 'var(--color-success)', 'var(--color-warning)', 'var(--color-danger)'][i]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px' }}
                formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* System Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* OS Info */}
        <DetailCard title="System Information" icon={Monitor}>
          {metrics?.os && (
            <dl className="space-y-3">
              <DetailRow label="OS" value={`${metrics.os.distro} ${metrics.os.release}`} />
              <DetailRow label="Architecture" value={metrics.os.arch} />
              <DetailRow label="Hostname" value={metrics.os.hostname} />
              <DetailRow label="Uptime" value={formatDuration(Math.floor(metrics.os.uptime / 60))} />
            </dl>
          )}
        </DetailCard>

        {/* CPU Details */}
        <DetailCard title="CPU Details" icon={Cpu}>
          {metrics?.cpu && (
            <dl className="space-y-3">
              <DetailRow label="Model" value={metrics.cpu.model} />
              <DetailRow label="Cores / Threads" value={`${metrics.cpu.cores} / ${metrics.cpu.cores * 2}`} />
              <DetailRow label="Base Speed" value={`${(metrics.cpu.speed / 1000).toFixed(1)} GHz`} />
              <DetailRow label="Current Usage" value={`${cpuUsage.toFixed(1)}%`} />
              {metrics.cpu.temperatures && metrics.cpu.temperatures.length > 0 && (
                <DetailRow label="Avg Temperature" value={`${Math.round(metrics.cpu.temperatures.reduce((a, b) => a + b, 0) / metrics.cpu.temperatures.length)}°C`} />
              )}
            </dl>
          )}
        </DetailCard>

        {/* Memory Details */}
        <DetailCard title="Memory Details" icon={HardDrive}>
          {metrics?.memory && (
            <dl className="space-y-3">
              <DetailRow label="Total" value={formatBytes(metrics.memory.total)} />
              <DetailRow label="Used" value={formatBytes(metrics.memory.used)} />
              <DetailRow label="Available" value={formatBytes(metrics.memory.available)} />
              <DetailRow label="Swap" value={formatBytes(metrics.memory.swapUsed)} />
            </dl>
          )}
        </DetailCard>
      </div>

      {/* Disks */}
      <div className={cn(card, 'p-5', animateIn)}>
        <h3 className="text-heading-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
          <HardDrive className="w-5 h-5 text-accent-primary" />
          Storage Devices
        </h3>
        <div className="space-y-3">
          {metrics?.disks.map((disk, index) => (
            <div key={index} className="p-4 rounded-lg bg-surface-secondary/50">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-accent-primary/10 flex items-center justify-center">
                    <HardDrive className="w-5 h-5 text-accent-primary" />
                  </div>
                  <div>
                    <p className="text-body font-medium text-text-primary">{disk.mount}</p>
                    <p className="text-caption text-text-secondary">{disk.fstype} • {formatBytes(disk.total)}</p>
                  </div>
                </div>
                <span className={cn(badge, disk.usedPercent > 80 ? badgeDanger : disk.usedPercent > 60 ? badgeWarning : badgeSuccess)}>
                  {disk.usedPercent.toFixed(1)}% used
                </span>
              </div>
              <div className="h-2 bg-surface rounded-full overflow-hidden">
                <div 
                  className="h-full bg-accent-primary rounded-full transition-all duration-500"
                  style={{ width: `${disk.usedPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-caption text-text-secondary mt-1">
                <span>Used: {formatBytes(disk.used)}</span>
                <span>Free: {formatBytes(disk.free)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Processes */}
      <div className={cn(card, 'p-5', animateIn)}>
        <h3 className="text-heading-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-accent-primary" />
          Top Processes
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border text-caption text-text-secondary">
                <th className="pb-2 pr-4">PID</th>
                <th className="pb-2 pr-4">Name</th>
                <th className="pb-2 pr-4">CPU %</th>
                <th className="pb-2 pr-4">Memory %</th>
              </tr>
            </thead>
            <tbody>
              {metrics?.processes.topCpu.map((proc, i) => (
                <tr key={i} className="border-b border-border/50 last:border-0">
                  <td className="py-2 pr-4 text-body-sm font-mono text-text-primary">{proc.pid}</td>
                  <td className="py-2 pr-4 text-body-sm text-text-primary">{proc.name}</td>
                  <td className="py-2 pr-4 text-body-sm text-text-secondary">{proc.cpu.toFixed(1)}%</td>
                  <td className="py-2 text-body-sm text-text-secondary">{proc.mem.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Actions */}
      <div className={cn(card, 'p-5', animateIn)}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-heading-sm font-semibold text-text-primary flex items-center gap-2">
            <Zap className="w-5 h-5 text-accent-primary" />
            Quick Actions
          </h3>
          <button 
            onClick={() => setShowActions(!showActions)}
            className={cn(btn, btnGhost, btnSm)}
          >
            {showActions ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {showActions ? 'Hide' : 'Show'}
          </button>
        </div>

        <AnimatePresence>
          {showActions && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              {demoActions.map(action => (
                <button
                  key={action.id}
                  onClick={() => handleAction(action)}
                  className={cn(
                    'p-4 rounded-lg border-2 transition-all',
                    'flex items-center gap-3',
                    'border-border hover:border-accent-primary/50 hover:bg-surface-secondary'
                  )}
                >
                  <div className="w-10 h-10 rounded-lg bg-accent-primary/10 flex items-center justify-center">
                    {action.icon === 'code' && <ExternalLink className="w-5 h-5 text-accent-primary" />}
                    {action.icon === 'terminal' && <Maximize2 className="w-5 h-5 text-accent-primary" />}
                    {action.icon === 'github' && <Zap className="w-5 h-5 text-accent-primary" />}
                    {action.icon === 'monitor' && <Monitor className="w-5 h-5 text-accent-primary" />}
                    {action.icon === 'bell' && <Activity className="w-5 h-5 text-accent-primary" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-body font-medium text-text-primary truncate">{action.label}</p>
                    <p className="text-caption text-text-secondary truncate">{action.description}</p>
                  </div>
                  {action.requiresConfirmation && (
                    <AlertTriangle className="w-5 h-5 text-warning" />
                  )}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ============================================
// Helper Components
// ============================================

function MetricCard({ title, icon: Icon, value, color, progress, trend, subtitle }: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  color: string;
  progress: number;
  trend?: 'up' | 'down' | 'neutral';
  subtitle?: string;
}) {
  const trendIcons = { up: TrendingUp, down: TrendingDown, neutral: Minus };
  const trendColors = { up: 'danger', down: 'success', neutral: 'text-text-secondary' };
  const TrendIcon = trendIcons[trend || 'neutral'];
  
  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <div className="flex items-start justify-between mb-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', `bg-${color}/10`)}>
          <Icon className={cn('w-5 h-5', `text-${color}`)} />
        </div>
        {trend && (
          <TrendIcon className={cn('w-5 h-5', `text-${trendColors[trend]}`)} />
        )}
      </div>
      <p className="text-caption text-text-secondary">{title}</p>
      <p className="text-display-sm font-bold text-text-primary mt-1">{value}</p>
      <div className="h-1.5 bg-surface-secondary rounded-full overflow-hidden mt-3">
        <div 
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.min(progress, 1) * 100}%`, backgroundColor: `var(--color-${color})` }}
        />
      </div>
      {subtitle && (
        <p className="text-caption text-text-secondary mt-2">{subtitle}</p>
      )}
    </div>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <div className="mb-4">
        <h3 className="text-heading-sm font-semibold text-text-primary">{title}</h3>
        {subtitle && <p className="text-caption text-text-secondary">{subtitle}</p>}
      </div>
      <div className="h-[200px]">{children}</div>
    </div>
  );
}

function DetailCard({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <h3 className="text-heading-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
        <Icon className="w-5 h-5 text-accent-primary" />
        {title}
      </h3>
      {children}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-body-sm text-text-secondary">{label}</dt>
      <dd className="text-body-sm font-medium text-text-primary text-right max-w-[60%] truncate">{value}</dd>
    </div>
  );
}

// Import toast
import toast from 'react-hot-toast';
import { formatTime } from '../../utils/date';