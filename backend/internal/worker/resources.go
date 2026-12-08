package worker

import (
	"os"
	"runtime"
	"strconv"
	"strings"
	"time"
)

const jobCPUReservation = 2.0
const jobMemoryReservation = 1 << 30

func resourceText(path string) string {
	raw, _ := os.ReadFile(path)
	return strings.TrimSpace(string(raw))
}

func resourceField(text, name string) float64 {
	for _, line := range strings.Split(text, "\n") {
		fields := strings.Fields(line)
		if len(fields) >= 2 && fields[0] == name {
			value, _ := strconv.ParseFloat(fields[1], 64)
			return value
		}
	}
	return 0
}

func cgroupHeadroom(readText func(string) string, controller string) float64 {
	limit, err := strconv.ParseFloat(readText("/sys/fs/cgroup/"+controller+".max"), 64)
	if err != nil {
		return -1
	}
	used, err := strconv.ParseFloat(readText("/sys/fs/cgroup/"+controller+".current"), 64)
	if err != nil {
		return -1
	}
	if controller == "memory" {
		used -= resourceField(readText("/sys/fs/cgroup/memory.stat"), "inactive_file")
	}
	return max(0, limit-max(0, used))
}

type cpuSample struct {
	total, idle, containerUse float64
	at                        time.Time
}

func sampleCPU(readText func(string) string) cpuSample {
	stats := strings.Fields(strings.SplitN(readText("/proc/stat"), "\n", 2)[0])
	sample := cpuSample{at: time.Now(), containerUse: resourceField(readText("/sys/fs/cgroup/cpu.stat"), "usage_usec")}
	// The first eight counters omit guest time, already included in user/nice.
	for i := 1; i < min(len(stats), 9); i++ {
		value, _ := strconv.ParseFloat(stats[i], 64)
		sample.total += value
		if i == 4 {
			sample.idle = value
		}
	}
	return sample
}

func resourceAdmission(readText func(string) string) func(int) bool {
	previous := sampleCPU(readText)
	return func(active int) bool {
		current := sampleCPU(readText)
		old := previous
		previous = current
		cpus := float64(runtime.GOMAXPROCS(0))
		quota := strings.Fields(readText("/sys/fs/cgroup/cpu.max"))
		if len(quota) == 2 && quota[0] != "max" {
			limit, _ := strconv.ParseFloat(quota[0], 64)
			period, _ := strconv.ParseFloat(quota[1], 64)
			if limit > 0 && period > 0 {
				cpus = min(cpus, limit/period)
			}
		}
		reservation := min(jobCPUReservation, cpus)
		if float64(active+1)*reservation > cpus {
			return false
		}
		if current.total > old.total {
			idle := (current.idle - old.idle) / (current.total - old.total)
			if idle < 0.1 || (active > 0 && idle*float64(runtime.NumCPU()) < reservation) {
				return false
			}
			elapsed := current.at.Sub(old.at).Seconds()
			busy := (current.containerUse - old.containerUse) / (elapsed * 1e6)
			if cpus-busy < reservation {
				return false
			}
		} else if active > 0 {
			return false
		}
		needed := float64(jobMemoryReservation) * (1 + float64(active)/2)
		hostMemory := resourceField(readText("/proc/meminfo"), "MemAvailable:") * 1024
		if active > 0 && hostMemory == 0 {
			return false
		}
		if hostMemory > 0 && hostMemory < needed {
			return false
		}
		if available := cgroupHeadroom(readText, "memory"); available >= 0 && available < needed {
			return false
		}
		if available := cgroupHeadroom(readText, "pids"); available >= 0 && available < 64 {
			return false
		}
		return true
	}
}
