package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"vpstatus/agent/internal/executor"
	"vpstatus/agent/internal/metrics"
	"vpstatus/agent/internal/reporter"
)

type AgentConfig struct {
	PanelURL string `json:"panel_url"`
	Token    string `json:"token"`
	ServerID string `json:"server_id"`
	Interval int    `json:"interval"` // seconds
}

func configPath() string {
	if dir, err := os.UserConfigDir(); err == nil {
		return filepath.Join(dir, "vpstatus-agent", "config.json")
	}
	return "/etc/vpstatus/agent.json"
}

func main() {
	var (
		panelURL   = flag.String("panel", "", "Panel URL (e.g. https://status.example.com)")
		regKey     = flag.String("key", "", "Registration key")
		token      = flag.String("token", "", "Agent token (skip registration)")
		interval   = flag.Int("interval", 60, "Report interval in seconds")
		install    = flag.Bool("install", false, "Install as system service")
		uninstall  = flag.Bool("uninstall", false, "Uninstall system service")
	)
	flag.Parse()

	if *install {
		if err := installService(); err != nil {
			fmt.Fprintf(os.Stderr, "Install failed: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("Service installed successfully")
		return
	}
	if *uninstall {
		if err := uninstallService(); err != nil {
			fmt.Fprintf(os.Stderr, "Uninstall failed: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("Service uninstalled")
		return
	}

	cfgFile := configPath()
	var cfg AgentConfig

	// Load existing config if no flags given
	if *panelURL == "" && *regKey == "" && *token == "" {
		data, err := os.ReadFile(cfgFile)
		if err != nil {
			fmt.Fprintln(os.Stderr, "No config found. Run with -panel and -key to register.")
			os.Exit(1)
		}
		if err := json.Unmarshal(data, &cfg); err != nil {
			fmt.Fprintln(os.Stderr, "Invalid config:", err)
			os.Exit(1)
		}
	} else {
		cfg.PanelURL = *panelURL
		cfg.Interval = *interval
	}

	sysInfo, err := metrics.GetSystemInfo()
	if err != nil {
		sysInfo = &metrics.SystemInfo{Hostname: "unknown"}
	}

	ctx, cancel := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer cancel()

	// Register if needed
	if cfg.Token == "" {
		if *regKey == "" && *token == "" {
			fmt.Fprintln(os.Stderr, "Provide -key (registration key) or -token")
			os.Exit(1)
		}
		if *token != "" {
			cfg.Token = *token
		} else {
			fmt.Println("Registering with panel...")
			id, tok, err := reporter.Register(ctx, cfg.PanelURL, *regKey, sysInfo)
			if err != nil {
				fmt.Fprintln(os.Stderr, "Registration failed:", err)
				os.Exit(1)
			}
			cfg.ServerID = id
			cfg.Token = tok
			fmt.Printf("Registered as %s\n", id)
		}
		// Save config
		os.MkdirAll(filepath.Dir(cfgFile), 0700)
		data, _ := json.MarshalIndent(cfg, "", "  ")
		os.WriteFile(cfgFile, data, 0600)
	}

	cmdCh := make(chan reporter.Command, 64)

	// Start command executor
	go func() {
		for {
			select {
			case <-ctx.Done():
				return
			case cmd := <-cmdCh:
				go executor.Handle(ctx, cmd, cfg.PanelURL, cfg.Token)
			}
		}
	}()

	fmt.Printf("VPStatus Agent started (interval: %ds)\n", cfg.Interval)
	if err := reporter.Run(ctx, reporter.Config{
		PanelURL: cfg.PanelURL,
		Token:    cfg.Token,
		Interval: time.Duration(cfg.Interval) * time.Second,
	}, sysInfo, cmdCh); err != nil && err != context.Canceled {
		fmt.Fprintln(os.Stderr, "Reporter error:", err)
		os.Exit(1)
	}
}
