import si from 'systeminformation';
import { SystemMetrics } from '@dayline/shared';

export async function collectSystemMetrics(): Promise<SystemMetrics> {
  const [
    cpu,
    cpuTemp,
    mem,
    disks,
    network,
    battery,
    os,
    processes,
  ] = await Promise.all([
    si.cpu(),
    si.cpuTemperature(),
    si.mem(),
    si.fsSize(),
    si.networkStats(),
    si.battery(),
    si.osInfo(),
    si.processes(),
  ]);

  // Get top processes by CPU and memory
  const allProcesses = await si.processes();
  const topCpu = allProcesses.list
    .sort((a, b) => b.cpu - a.cpu)
    .slice(0, 5)
    .map(p => ({ pid: p.pid, name: p.name, cpu: p.cpu, mem: p.mem }));
  
  const topMem = allProcesses.list
    .sort((a, b) => b.mem - a.mem)
    .slice(0, 5)
    .map(p => ({ pid: p.pid, name: p.name, cpu: p.cpu, mem: p.mem }));

  // Network interfaces with speeds
  const netInterfaces = await si.networkInterfaces();
  const networkStats = network.map((iface, i) => {
    const netIface = netInterfaces.find(n => n.iface === iface.iface);
    return {
      name: iface.iface,
      ip4: netIface?.ip4 || '',
      ip6: netIface?.ip6 || '',
      mac: netIface?.mac || '',
      speed: netIface?.speed || 0,
      rxBytes: iface.rx_bytes,
      txBytes: iface.tx_bytes,
      rxSec: iface.rx_sec,
      txSec: iface.tx_sec,
    };
  });

  const cpuData = cpu as any;
  const batteryData = battery as any;
  const osData = os as any;
  
  return {
    timestamp: new Date(),
    cpu: {
      usage: cpuData.currentLoad || 0,
      cores: cpu.cores,
      model: cpu.manufacturer + ' ' + cpu.brand,
      speed: cpu.speed,
      temperatures: cpuTemp?.cores || [],
    },
    memory: {
      total: mem.total,
      used: mem.used,
      free: mem.free,
      active: mem.active,
      available: mem.available,
      swapTotal: mem.swaptotal,
      swapUsed: mem.swapused,
    },
    disks: disks.map(d => ({
      device: d.fs,
      mount: d.mount,
      fstype: d.type,
      total: d.size,
      used: d.used,
      free: d.available,
      usedPercent: d.use,
    })),
    network: {
      interfaces: networkStats,
    },
    battery: battery.hasBattery ? {
      percentage: batteryData.percent || 0,
      charging: batteryData.isCharging || false,
      timeRemaining: batteryData.timeRemaining === -1 ? undefined : batteryData.timeRemaining,
      capacity: batteryData.capacity || 0,
      cycleCount: batteryData.cycleCount || 0,
    } : undefined,
    os: {
      platform: os.platform,
      distro: os.distro,
      release: os.release,
      kernel: os.kernel,
      arch: os.arch,
      uptime: osData.uptime || 0,
      hostname: os.hostname,
    },
    processes: {
      total: allProcesses.all,
      running: allProcesses.running,
      sleeping: allProcesses.sleeping,
      topCpu,
      topMem,
    },
  };
}