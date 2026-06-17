//go:build windows

package service

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

func Install() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exe, _ = filepath.Abs(exe)
	out, err := exec.Command("sc", "create", "VPStatusAgent",
		"binPath=", exe, "start=", "auto",
		"DisplayName=", "VPStatus Agent").CombinedOutput()
	if err != nil {
		return fmt.Errorf("sc create: %s", out)
	}
	return exec.Command("sc", "start", "VPStatusAgent").Run()
}

func Uninstall() error {
	exec.Command("sc", "stop", "VPStatusAgent").Run()
	return exec.Command("sc", "delete", "VPStatusAgent").Run()
}
