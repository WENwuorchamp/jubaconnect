#!/usr/bin/env node
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');

const root = path.resolve(__dirname, '..');

function ensureEnv(srcRel, destRel) {
  const src = path.join(root, srcRel);
  const dest = path.join(root, destRel);
  if (!fs.existsSync(dest) && fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`[JubaConnect] Created ${destRel} from ${srcRel}`);
  }
}

function killPortProcesses(port) {
  if (process.platform === 'win32') return;
  const cmds = [
    `fuser -k -9 ${port}/tcp 2>/dev/null || true`,
    `lsof -ti :${port} 2>/dev/null | xargs -r kill -9 2>/dev/null || true`,
  ];
  for (const cmd of cmds) {
    try {
      execSync(cmd, { stdio: 'ignore' });
    } catch {
      // ignore if utility is not installed
    }
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once('error', () => resolve(false))
      .once('listening', () => tester.close(() => resolve(true)))
      .listen(port);
  });
}

async function waitForPortFree(port, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isPortFree(port)) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

ensureEnv('backend/.env.example', 'backend/.env');
ensureEnv('frontend/.env.example', 'frontend/.env.local');

let children = [];

async function main() {
  // Automatically clear any stale JubaConnect instances holding ports 4000 or 3000
  killPortProcesses(4000);
  killPortProcesses(3000);

  const [p4000Free, p3000Free] = await Promise.all([
    waitForPortFree(4000),
    waitForPortFree(3000),
  ]);

  if (!p4000Free) {
    console.error('❌ Port 4000 is still busy. Run: sudo lsof -i :4000');
    process.exit(1);
  }
  if (!p3000Free) {
    console.error('❌ Port 3000 is still busy. Run: sudo lsof -i :3000');
    process.exit(1);
  }

  console.log('🚀 Starting JubaConnect Backend (:4000) + Frontend (:3000)...\n');

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  children = [
    spawn(npmCmd, ['--prefix', 'backend', 'run', 'dev'], {
      cwd: root,
      stdio: 'inherit',
      detached: process.platform !== 'win32',
    }),
    spawn(npmCmd, ['--prefix', 'frontend', 'run', 'dev'], {
      cwd: root,
      stdio: 'inherit',
      detached: process.platform !== 'win32',
    }),
  ];
}

function shutdown() {
  for (const child of children) {
    try {
      if (process.platform !== 'win32' && child.pid) {
        process.kill(-child.pid, 'SIGTERM');
      } else if (!child.killed) {
        child.kill('SIGTERM');
      }
    } catch {
      // already exited
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main();
