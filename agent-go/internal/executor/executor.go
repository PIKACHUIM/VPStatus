package executor

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"vpstatus/agent/internal/reporter"
)

type ResultPayload struct {
	ID   string `json:"id"`
	Data any    `json:"data"`
}

type FirewallRule struct {
	Protocol string `json:"protocol"`
	Port     int    `json:"port"`
	Action   string `json:"action"` // allow|deny
}

type CronTask struct {
	ID       string `json:"id"`
	Schedule string `json:"schedule"`
	Command  string `json:"command"`
}

type ServiceInfo struct {
	Name   string `json:"name"`
	Status string `json:"status"`
}

type FileEntry struct {
	Name    string `json:"name"`
	Path    string `json:"path"`
	IsDir   bool   `json:"is_dir"`
	Size    int64  `json:"size"`
	ModTime int64  `json:"mod_time"`
	Mode    string `json:"mode"`
}

const cronDir = "/etc/vpstatus/cron"

func Handle(ctx context.Context, cmd reporter.Command, panelURL, token string) {
	var data any
	var err error

	switch cmd.Type {
	case "exec":
		var p struct {
			Command string `json:"command"`
		}
		json.Unmarshal(cmd.Payload, &p)
		data, err = runShell(ctx, p.Command)

	case "firewall_list":
		data, err = firewallList()
	case "firewall_add":
		var rule FirewallRule
		json.Unmarshal(cmd.Payload, &rule)
		err = firewallAdd(rule)
		data = map[string]bool{"ok": err == nil}
	case "firewall_del":
		var p struct {
			Rule string `json:"rule"`
		}
		json.Unmarshal(cmd.Payload, &p)
		err = firewallDel(p.Rule)
		data = map[string]bool{"ok": err == nil}

	case "cron_list":
		data, err = cronList()
	case "cron_set":
		var task CronTask
		json.Unmarshal(cmd.Payload, &task)
		err = cronSet(task)
		data = map[string]bool{"ok": err == nil}
	case "cron_del":
		var p struct {
			ID string `json:"id"`
		}
		json.Unmarshal(cmd.Payload, &p)
		err = cronDel(p.ID)
		data = map[string]bool{"ok": err == nil}

	case "service_list":
		data, err = serviceList()
	case "service_action":
		var p struct {
			Name   string `json:"name"`
			Action string `json:"action"`
		}
		json.Unmarshal(cmd.Payload, &p)
		err = serviceAction(p.Name, p.Action)
		data = map[string]bool{"ok": err == nil}

	case "file_list":
		var p struct {
			Path string `json:"path"`
		}
		json.Unmarshal(cmd.Payload, &p)
		data, err = fileList(p.Path)
	case "file_read":
		var p struct {
			Path string `json:"path"`
		}
		json.Unmarshal(cmd.Payload, &p)
		data, err = fileRead(p.Path)
	case "file_write":
		var p struct {
			Path     string `json:"path"`
			Content  string `json:"content"`
			Encoding string `json:"encoding"`
		}
		json.Unmarshal(cmd.Payload, &p)
		err = fileWrite(p.Path, p.Content, p.Encoding)
		data = map[string]bool{"ok": err == nil}
	case "file_delete":
		var p struct {
			Path string `json:"path"`
		}
		json.Unmarshal(cmd.Payload, &p)
		err = os.Remove(p.Path)
		data = map[string]bool{"ok": err == nil}
	case "file_rename":
		var p struct {
			From string `json:"from"`
			To   string `json:"to"`
		}
		json.Unmarshal(cmd.Payload, &p)
		err = os.Rename(p.From, p.To)
		data = map[string]bool{"ok": err == nil}
	}

	if err != nil {
		data = map[string]string{"error": err.Error()}
	}
	sendResult(panelURL, token, cmd.ID, data)
}

func sendResult(panelURL, token, cmdID string, data any) {
	payload, _ := json.Marshal(ResultPayload{ID: cmdID, Data: data})
	req, _ := http.NewRequest("POST", panelURL+"/api/agent/command-result", bytes.NewReader(payload))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 10 * time.Second}
	resp, _ := client.Do(req)
	if resp != nil {
		resp.Body.Close()
	}
}

func runShell(ctx context.Context, command string) (map[string]any, error) {
	var cmd *exec.Cmd
	if runtime.GOOS == "windows" {
		cmd = exec.CommandContext(ctx, "cmd", "/C", command)
	} else {
		cmd = exec.CommandContext(ctx, "sh", "-c", command)
	}
	var out, errOut bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errOut
	err := cmd.Run()
	return map[string]any{
		"stdout":   out.String(),
		"stderr":   errOut.String(),
		"exitCode": cmd.ProcessState.ExitCode(),
	}, err
}

func firewallList() (any, error) {
	if runtime.GOOS == "windows" {
		out, err := exec.Command("netsh", "advfirewall", "firewall", "show", "rule", "name=all").Output()
		return map[string]string{"backend": "netsh", "raw": string(out)}, err
	}
	if _, err := exec.LookPath("ufw"); err == nil {
		out, err := exec.Command("ufw", "status", "numbered").Output()
		return map[string]string{"backend": "ufw", "raw": string(out)}, err
	}
	out, err := exec.Command("iptables", "-L", "-n", "--line-numbers").Output()
	return map[string]string{"backend": "iptables", "raw": string(out)}, err
}

func firewallAdd(rule FirewallRule) error {
	proto := strings.ToLower(rule.Protocol)
	if runtime.GOOS == "windows" {
		action := "allow"
		if rule.Action == "deny" {
			action = "block"
		}
		return exec.Command("netsh", "advfirewall", "firewall", "add", "rule",
			fmt.Sprintf("name=VPS-%d", rule.Port), "dir=in", "action="+action,
			"protocol="+proto, fmt.Sprintf("localport=%d", rule.Port)).Run()
	}
	if _, err := exec.LookPath("ufw"); err == nil {
		return exec.Command("ufw", rule.Action, fmt.Sprintf("%d/%s", rule.Port, proto)).Run()
	}
	action := "ACCEPT"
	if rule.Action == "deny" {
		action = "DROP"
	}
	return exec.Command("iptables", "-A", "INPUT", "-p", proto,
		"--dport", fmt.Sprintf("%d", rule.Port), "-j", action).Run()
}

func firewallDel(rule string) error {
	if runtime.GOOS == "windows" {
		return exec.Command("netsh", "advfirewall", "firewall", "delete", "rule", "name="+rule).Run()
	}
	if _, err := exec.LookPath("ufw"); err == nil {
		return exec.Command("ufw", "delete", rule).Run()
	}
	return exec.Command("iptables", "-D", "INPUT", rule).Run()
}

func cronList() (any, error) {
	if runtime.GOOS == "windows" {
		out, err := exec.Command("schtasks", "/query", "/fo", "LIST").Output()
		return map[string]string{"raw": string(out)}, err
	}
	os.MkdirAll(cronDir, 0700)
	entries, err := os.ReadDir(cronDir)
	if err != nil {
		return nil, err
	}
	var tasks []CronTask
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		data, _ := os.ReadFile(filepath.Join(cronDir, e.Name()))
		var t CronTask
		if json.Unmarshal(data, &t) == nil {
			tasks = append(tasks, t)
		}
	}
	return tasks, nil
}

func cronSet(task CronTask) error {
	if runtime.GOOS == "windows" {
		return exec.Command("schtasks", "/create", "/tn", "VPS-"+task.ID,
			"/tr", task.Command, "/sc", "MINUTE", "/mo", "1", "/f").Run()
	}
	os.MkdirAll(cronDir, 0700)
	data, _ := json.Marshal(task)
	if err := os.WriteFile(filepath.Join(cronDir, task.ID+".json"), data, 0600); err != nil {
		return err
	}
	line := fmt.Sprintf("%s %s # vpstatus:%s\n", task.Schedule, task.Command, task.ID)
	return updateCrontab(task.ID, line)
}

func cronDel(id string) error {
	if runtime.GOOS == "windows" {
		return exec.Command("schtasks", "/delete", "/tn", "VPS-"+id, "/f").Run()
	}
	os.Remove(filepath.Join(cronDir, id+".json"))
	return updateCrontab(id, "")
}

func updateCrontab(id, line string) error {
	out, _ := exec.Command("crontab", "-l").Output()
	lines := strings.Split(string(out), "\n")
	var result []string
	for _, l := range lines {
		if !strings.Contains(l, "# vpstatus:"+id) {
			result = append(result, l)
		}
	}
	if line != "" {
		result = append(result, strings.TrimRight(line, "\n"))
	}
	cmd := exec.Command("crontab", "-")
	cmd.Stdin = strings.NewReader(strings.Join(result, "\n"))
	return cmd.Run()
}

func serviceList() (any, error) {
	if runtime.GOOS == "windows" {
		out, err := exec.Command("sc", "query", "type=", "all", "state=", "all").Output()
		return map[string]string{"raw": string(out)}, err
	}
	out, err := exec.Command("systemctl", "list-units", "--type=service", "--all", "--no-pager", "--plain").Output()
	if err != nil {
		return nil, err
	}
	var services []ServiceInfo
	for _, line := range strings.Split(string(out), "\n")[1:] {
		fields := strings.Fields(line)
		if len(fields) < 4 {
			continue
		}
		services = append(services, ServiceInfo{
			Name:   fields[0],
			Status: fields[2] + "/" + fields[3],
		})
	}
	return services, nil
}

func serviceAction(name, action string) error {
	if runtime.GOOS == "windows" {
		cmds := map[string]string{"start": "start", "stop": "stop"}
		c, ok := cmds[action]
		if !ok {
			return fmt.Errorf("unknown action: %s", action)
		}
		return exec.Command("sc", c, name).Run()
	}
	return exec.Command("systemctl", action, name).Run()
}

func fileList(path string) (any, error) {
	entries, err := os.ReadDir(path)
	if err != nil {
		return nil, err
	}
	var files []FileEntry
	for _, e := range entries {
		info, _ := e.Info()
		var size int64
		var modTime int64
		var modeStr string
		var mode fs.FileMode
		if info != nil {
			size = info.Size()
			modTime = info.ModTime().Unix()
			mode = info.Mode()
			modeStr = mode.String()
		}
		files = append(files, FileEntry{
			Name:    e.Name(),
			Path:    filepath.Join(path, e.Name()),
			IsDir:   e.IsDir(),
			Size:    size,
			ModTime: modTime,
			Mode:    modeStr,
		})
	}
	return files, nil
}

func fileRead(path string) (map[string]string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	return map[string]string{"content": base64.StdEncoding.EncodeToString(data)}, nil
}

func fileWrite(path, content, encoding string) error {
	var data []byte
	if encoding == "base64" {
		var err error
		data, err = base64.StdEncoding.DecodeString(content)
		if err != nil {
			return err
		}
	} else {
		data = []byte(content)
	}
	os.MkdirAll(filepath.Dir(path), 0755)
	return os.WriteFile(path, data, 0644)
}
