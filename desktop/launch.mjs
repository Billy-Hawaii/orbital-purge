#!/usr/bin/env node
// Dev launcher: resolves the Electron binary and starts the desktop shell.
// Removing ELECTRON_RUN_AS_NODE keeps Electron in GUI mode even in terminals
// that inherit that variable (common in Node tooling environments).
import { spawn } from 'node:child_process';
import electronPath from 'electron';

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const executable = env.ORBITAL_ELECTRON_BIN || electronPath;
const child = spawn(executable, ['.', ...process.argv.slice(2)], {
  cwd: new URL('..', import.meta.url),
  env,
  stdio: 'inherit',
});
child.on('error', (error) => {
  console.error('Could not start Electron:', error.message);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
