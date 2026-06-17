package main

import "vpstatus/agent/internal/service"

func installService() error   { return service.Install() }
func uninstallService() error { return service.Uninstall() }
