//go:build linux || darwin

package service

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"text/template"
)

const unitTpl = `[Unit]
Description=VPStatus Agent
After=network.target

[Service]
ExecStart={{.ExecPath}}
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
`

func Install() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exe, _ = filepath.Abs(exe)

	t, _ := template.New("unit").Parse(unitTpl)
	f, err := os.Create("/etc/systemd/system/vpstatus-agent.service")
	if err != nil {
		return fmt.Errorf("need root: %w", err)
	}
	defer f.Close()
	t.Execute(f, struct{ ExecPath string }{exe})

	exec.Command("systemctl", "daemon-reload").Run()
	exec.Command("systemctl", "enable", "vpstatus-agent").Run()
	return exec.Command("systemctl", "start", "vpstatus-agent").Run()
}

func Uninstall() error {
	exec.Command("systemctl", "stop", "vpstatus-agent").Run()
	exec.Command("systemctl", "disable", "vpstatus-agent").Run()
	os.Remove("/etc/systemd/system/vpstatus-agent.service")
	return exec.Command("systemctl", "daemon-reload").Run()
}
