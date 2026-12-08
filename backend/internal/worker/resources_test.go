package worker

import (
	"fmt"
	"runtime"
	"testing"
)

func TestWorkerAdmissionTracksResourcesBeyondTwoJobs(t *testing.T) {
	previous := runtime.GOMAXPROCS(12)
	defer runtime.GOMAXPROCS(previous)
	counter := 0
	values := map[string]string{
		"/sys/fs/cgroup/cpu.max":        "1200000 100000",
		"/sys/fs/cgroup/cpu.stat":       "usage_usec 0",
		"/proc/meminfo":                 "MemAvailable: 16777216 kB",
		"/sys/fs/cgroup/memory.max":     "max",
		"/sys/fs/cgroup/memory.current": "0",
		"/sys/fs/cgroup/pids.max":       "max",
		"/sys/fs/cgroup/pids.current":   "0",
	}
	read := func(path string) string {
		if path == "/proc/stat" {
			counter++
			return fmt.Sprintf("cpu %d 0 0 %d 0 0 0 0", counter*10, counter*90)
		}
		return values[path]
	}
	admit := resourceAdmission(read)
	if !admit(5) {
		t.Fatal("available resources did not admit a sixth job")
	}
	if admit(6) {
		t.Fatal("CPU reservations exceeded current capacity")
	}
	values["/proc/meminfo"] = "MemAvailable: 1 kB"
	if admit(2) {
		t.Fatal("a job was admitted under host memory pressure")
	}
	values["/proc/meminfo"] = "MemAvailable: 16777216 kB"
	values["/sys/fs/cgroup/memory.max"] = "1024"
	if admit(2) {
		t.Fatal("a job was admitted under container memory pressure")
	}
	values["/sys/fs/cgroup/memory.max"] = "max"
	values["/sys/fs/cgroup/cpu.max"] = "400000 100000"
	if admit(2) {
		t.Fatal("a job ignored a reduced container CPU allocation")
	}
	values["/sys/fs/cgroup/cpu.max"] = "1200000 100000"
	if !admit(2) {
		t.Fatal("queued work did not resume after resources recovered")
	}
}
