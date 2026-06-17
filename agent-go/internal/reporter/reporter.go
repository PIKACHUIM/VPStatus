package reporter

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"vpstatus/agent/internal/metrics"
)

type Config struct {
	PanelURL string
	Token    string
	Interval time.Duration
}

type ReportPayload struct {
	Metrics    *metrics.Metrics    `json:"metrics"`
	Hostname   string              `json:"hostname,omitempty"`
	OSType     string              `json:"os_type,omitempty"`
	OSName     string              `json:"os_name,omitempty"`
	Kernel     string              `json:"kernel,omitempty"`
	ReportedIP string              `json:"reported_ip,omitempty"`
}

type CommandList struct {
	Commands []Command `json:"commands"`
}

type Command struct {
	ID      string          `json:"id"`
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

func Run(ctx context.Context, cfg Config, sysInfo *metrics.SystemInfo, cmdCh chan<- Command) error {
	client := &http.Client{Timeout: 10 * time.Second}
	ticker := time.NewTicker(cfg.Interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-ticker.C:
			m, err := metrics.Collect()
			if err != nil {
				continue
			}
			payload := ReportPayload{
				Metrics:  m,
				Hostname: sysInfo.Hostname,
				OSType:   sysInfo.OSType,
				OSName:   sysInfo.OSName,
				Kernel:   sysInfo.Kernel,
			}
			data, _ := json.Marshal(payload)
			req, _ := http.NewRequestWithContext(ctx, "POST", cfg.PanelURL+"/api/agent/report", bytes.NewReader(data))
			req.Header.Set("Authorization", "Bearer "+cfg.Token)
			req.Header.Set("Content-Type", "application/json")
			resp, err := client.Do(req)
			if err != nil {
				continue
			}
			var result CommandList
			if err := json.NewDecoder(resp.Body).Decode(&result); err == nil {
				for _, cmd := range result.Commands {
					cmdCh <- cmd
				}
			}
			resp.Body.Close()
		}
	}
}

func Register(ctx context.Context, panelURL, registrationKey string, sysInfo *metrics.SystemInfo) (serverID, token string, err error) {
	payload := map[string]string{
		"registrationKey": registrationKey,
		"hostname":        sysInfo.Hostname,
		"os_type":         sysInfo.OSType,
		"os_name":         sysInfo.OSName,
		"kernel":          sysInfo.Kernel,
	}
	data, _ := json.Marshal(payload)
	client := &http.Client{Timeout: 10 * time.Second}
	req, _ := http.NewRequestWithContext(ctx, "POST", panelURL+"/api/agent/register", bytes.NewReader(data))
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return "", "", err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != 201 && resp.StatusCode != 200 {
		return "", "", fmt.Errorf("register failed: %s", body)
	}
	var result struct {
		ServerID string `json:"serverId"`
		Token    string `json:"token"`
	}
	if err := json.Unmarshal(body, &result); err != nil {
		return "", "", err
	}
	return result.ServerID, result.Token, nil
}
