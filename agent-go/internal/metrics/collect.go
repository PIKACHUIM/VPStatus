package metrics

import (
	"runtime"
	"time"

	"github.com/shirou/gopsutil/v3/cpu"
	"github.com/shirou/gopsutil/v3/disk"
	"github.com/shirou/gopsutil/v3/host"
	"github.com/shirou/gopsutil/v3/mem"
	"github.com/shirou/gopsutil/v3/net"
)

type Metrics struct {
	Uptime     uint64  `json:"uptime"`
	CPUUsage   float64 `json:"cpu_usage"`
	CPUCores   int     `json:"cpu_cores"`
	RAMTotal   uint64  `json:"ram_total"`
	RAMUsed    uint64  `json:"ram_used"`
	DiskTotal  uint64  `json:"disk_total"`
	DiskUsed   uint64  `json:"disk_used"`
	NetIn      uint64  `json:"net_in"`
	NetOut     uint64  `json:"net_out"`
	NetInTotal uint64  `json:"net_in_total"`
	NetOutTotal uint64 `json:"net_out_total"`
	Load1      float64 `json:"load_1,omitempty"`
	Load5      float64 `json:"load_5,omitempty"`
	Load15     float64 `json:"load_15,omitempty"`
	TS         int64   `json:"ts"`
}

type SystemInfo struct {
	Hostname string `json:"hostname"`
	OSType   string `json:"os_type"`
	OSName   string `json:"os_name"`
	Kernel   string `json:"kernel"`
}

var (
	lastNetIn  uint64
	lastNetOut uint64
	lastTime   time.Time
)

func Collect() (*Metrics, error) {
	m := &Metrics{TS: time.Now().Unix(), CPUCores: runtime.NumCPU()}

	if uptime, err := host.Uptime(); err == nil {
		m.Uptime = uptime
	}

	if cpuPct, err := cpu.Percent(500*time.Millisecond, false); err == nil && len(cpuPct) > 0 {
		m.CPUUsage = cpuPct[0]
	}

	if vm, err := mem.VirtualMemory(); err == nil {
		m.RAMTotal = vm.Total
		m.RAMUsed = vm.Used
	}

	if du, err := disk.Usage("/"); err == nil {
		m.DiskTotal = du.Total
		m.DiskUsed = du.Used
	} else if runtime.GOOS == "windows" {
		if du2, err := disk.Usage("C:"); err == nil {
			m.DiskTotal = du2.Total
			m.DiskUsed = du2.Used
		}
	}

	if iocs, err := net.IOCounters(false); err == nil && len(iocs) > 0 {
		m.NetInTotal = iocs[0].BytesRecv
		m.NetOutTotal = iocs[0].BytesSent
		now := time.Now()
		if !lastTime.IsZero() {
			elapsed := now.Sub(lastTime).Seconds()
			if elapsed > 0 {
				m.NetIn = uint64(float64(m.NetInTotal-lastNetIn) / elapsed)
				m.NetOut = uint64(float64(m.NetOutTotal-lastNetOut) / elapsed)
			}
		}
		lastNetIn = m.NetInTotal
		lastNetOut = m.NetOutTotal
		lastTime = now
	}

	return m, nil
}

func GetSystemInfo() (*SystemInfo, error) {
	info, err := host.Info()
	if err != nil {
		return nil, err
	}
	return &SystemInfo{
		Hostname: info.Hostname,
		OSType:   runtime.GOOS,
		OSName:   info.Platform + " " + info.PlatformVersion,
		Kernel:   info.KernelVersion,
	}, nil
}
