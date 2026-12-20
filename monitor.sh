#!/bin/sh
export LC_ALL=en_US.UTF-8
exec /usr/bin/ruby - <<'RUBY'
require 'fiddle/import'
module Mac
  extend Fiddle::Importer
  dlload '/System/Library/Frameworks/IOKit.framework/IOKit', '/usr/lib/libSystem.B.dylib'
  extern 'void* IOServiceMatching(char*)'
  extern 'int IOServiceGetMatchingService(int, void*)'
  extern 'int IOServiceOpen(int, int, int, void*)'
  extern 'int IOServiceClose(int)'
  extern 'int IOObjectRelease(int)'
  extern 'int IOConnectCallStructMethod(int,int,void*,size_t,void*,void*)'
  extern 'int mach_host_self()'
  extern 'int host_statistics(int,int,void*,void*)'
  def self.temp
    service = IOServiceGetMatchingService(0, IOServiceMatching('AppleSMC'))
    return if service.zero?
    port = [0].pack('L')
    task = Fiddle::Pointer.new(handler['mach_task_self_'])[0,4].unpack1('L')
    return unless IOServiceOpen(service, task, 0, port).zero?
    conn = port.unpack1('L')
    %w[TCXC TC0F TC0E].each do |key|
      input = key.reverse.b + "\0"*76
      output = "\0"*80
      input.setbyte(42,9) # read key metadata
      next unless IOConnectCallStructMethod(conn,2,input,80,output,[80].pack('Q')).zero?
      next unless output.getbyte(40).zero? && output[28,4].unpack1('L') == 2 && output[32,4].reverse == 'sp78'
      input[28,4] = output[28,4]
      input.setbyte(42,5) # read bytes
      next unless IOConnectCallStructMethod(conn,2,input,80,output,[80].pack('Q')).zero? && output.getbyte(40).zero?
      value = output[48,2].unpack1('s>') / 256.0
      return value.round if value.between?(1,120)
    end
    nil
  ensure
    IOServiceClose(conn) if conn
    IOObjectRelease(service) if service && service != 0
  end
end
def ticks
  data = "\0"*16
  return unless Mac.host_statistics(Mac.mach_host_self,3,data,[4].pack('L')).zero?
  data.unpack('L4')
end
def traffic(dev)
  return unless dev
  row = IO.popen(['/usr/sbin/netstat','-ibn','-I',dev], &:read).lines.find { |l| l.split[1] && l.include?('<Link#') }
  return unless row
  [Process.clock_gettime(Process::CLOCK_MONOTONIC), *row.split.values_at(-5,-2).map(&:to_i)]
end
def memory
  total = `/usr/sbin/sysctl -n hw.memsize`.to_i
  stats = `/usr/bin/vm_stat`
  page = stats[/page size of (\d+)/,1].to_i
  values = stats.scan(/^([^:]+):\s+(\d+)/).to_h
  names = ['Anonymous pages','Pages wired down','Pages occupied by compressor','Pages purgeable']
  return '—' unless total>0 && page>0 && names.all? { |s| values[s] }
  anon, wired, compressed, purgeable = names.map { |s| values[s].to_i }
  "#{((anon + wired + compressed - purgeable)*100.0*page/total).round}%"
end
dev = `/sbin/route -n get default 2>/dev/null`[/interface: (\w+)/,1]
a = traffic(dev)
first = ticks
sleep 1
last = ticks
b = traffic(dev)
cpu = '—'
if first && last
  d = last.zip(first).map { |x,y| (x-y) & 0xffffffff }
  cpu = "#{(100.0*(d.sum-d[2])/d.sum).round}%" if d.sum>0
end
speeds = [1,2].map do |i|
  next '—' unless a && b && b[i]>=a[i] && b[0]>a[0]
  format('%.2f',(b[i]-a[i])*8e-6/(b[0]-a[0]))
end
temp = Mac.temp rescue nil
puts "CPU #{cpu}   RAM #{memory}   #{temp || '—'}°C   ↓#{speeds[0]} ↑#{speeds[1]} Мбит/с"
RUBY
