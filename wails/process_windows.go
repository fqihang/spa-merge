//go:build windows

package main

import "os/exec"

func configureCoreCommand(cmd *exec.Cmd) {
}

func terminateCoreProcess(cmd *exec.Cmd) {
	if cmd.Process != nil {
		_ = cmd.Process.Kill()
	}
}
