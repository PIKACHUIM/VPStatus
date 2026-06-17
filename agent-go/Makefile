BINARY = vpstatus-agent
VERSION ?= dev
LDFLAGS = -s -w -X main.Version=$(VERSION)

.PHONY: all linux windows darwin clean

all: linux windows darwin

linux:
	GOOS=linux GOARCH=amd64  go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-linux-amd64    ./cmd/agent
	GOOS=linux GOARCH=arm64  go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-linux-arm64    ./cmd/agent
	GOOS=linux GOARCH=386    go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-linux-386      ./cmd/agent

windows:
	GOOS=windows GOARCH=amd64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-windows-amd64.exe ./cmd/agent
	GOOS=windows GOARCH=386   go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-windows-386.exe   ./cmd/agent
	GOOS=windows GOARCH=arm64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-windows-arm64.exe ./cmd/agent

darwin:
	GOOS=darwin GOARCH=amd64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-darwin-amd64  ./cmd/agent
	GOOS=darwin GOARCH=arm64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-darwin-arm64  ./cmd/agent

clean:
	rm -rf dist/
