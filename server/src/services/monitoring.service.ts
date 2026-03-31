import { spawn } from 'child_process';
import db from '../db/index';
import { getIO } from '../sockets/index';

// ─── Allowed commands whitelist ──────────────────────────────────────
const ALLOWED_COMMANDS = ['ping', 'curl', 'ssh', 'docker', 'nmap', 'nc', 'wget', 'traceroute', 'nslookup', 'dig'];

// ─── Dangerous flags / patterns ─────────────────────────────────────
const DANGEROUS_PATTERNS = [
  /[;&|`$]/, // shell operators
  /\$\(/, // command substitution
  />\s*\//, // redirect to root
  /rm\s/, // rm command
  /dd\s/, // dd command
  /mkfs/, // format disk
  />\s*\/dev/, // write to device
];

type CheckStatus = 'ONLINE' | 'OFFLINE' | 'ERROR' | 'UNKNOWN';

interface MonitoredMachine {
  id: string;
  check_command: string;
  check_interval: number;
}

const pollingTimers = new Map<string, ReturnType<typeof setInterval>>();

/**
 * Parse and validate a monitoring command. Returns [command, args].
 */
export function parseCommand(raw: string): [string, string[]] {
  const trimmed = raw.trim();

  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(trimmed)) {
      throw Object.assign(new Error('Command contains disallowed characters or patterns'), { status: 400 });
    }
  }

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();

  if (!ALLOWED_COMMANDS.includes(cmd)) {
    throw Object.assign(new Error(`Command "${cmd}" is not in the allowed list: ${ALLOWED_COMMANDS.join(', ')}`), { status: 400 });
  }

  return [cmd, parts.slice(1)];
}

/**
 * Execute a monitoring command with a timeout.
 */
export function executeCommand(command: string, args: string[], timeoutMs = 15000): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let killed = false;

    const proc = spawn(command, args, {
      timeout: timeoutMs,
      shell: false,
      windowsHide: true,
    });

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
      if (stdout.length > 10000) stdout = stdout.slice(0, 10000);
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
      if (stderr.length > 5000) stderr = stderr.slice(0, 5000);
    });

    proc.on('error', (err) => {
      resolve({ exitCode: -1, stdout, stderr: err.message });
    });

    proc.on('close', (code) => {
      resolve({ exitCode: killed ? -1 : (code ?? -1), stdout, stderr });
    });

    setTimeout(() => {
      if (!proc.killed) {
        killed = true;
        proc.kill('SIGKILL');
      }
    }, timeoutMs);
  });
}

/**
 * Run a single check for a machine and persist the result.
 */
export async function runCheck(machineId: string): Promise<{ status: CheckStatus; output: string }> {
  const machine = await db('machines').where({ id: machineId }).first();
  if (!machine) throw Object.assign(new Error('Machine not found'), { status: 404 });
  if (!machine.check_command) throw Object.assign(new Error('No monitoring command configured'), { status: 400 });

  const [cmd, args] = parseCommand(machine.check_command);
  const result = await executeCommand(cmd, args);

  let checkStatus: CheckStatus;
  if (result.exitCode === 0) {
    checkStatus = 'ONLINE';
  } else if (result.exitCode === -1) {
    checkStatus = 'ERROR';
  } else {
    checkStatus = 'OFFLINE';
  }

  const output = (result.stdout + (result.stderr ? `\n--- stderr ---\n${result.stderr}` : '')).trim();

  await db('machines').where({ id: machineId }).update({
    check_status: checkStatus,
    last_check_at: new Date(),
    last_check_output: output.slice(0, 5000),
  });

  // Emit to all connected clients via Socket.io
  const io = getIO();
  if (io) {
    io.emit('machine:status', {
      machineId,
      status: checkStatus,
      output: output.slice(0, 2000),
      checkedAt: new Date().toISOString(),
    });
  }

  return { status: checkStatus, output };
}

/**
 * Start polling for a single machine.
 */
function startPolling(machine: MonitoredMachine) {
  stopPolling(machine.id);

  const intervalMs = Math.max(machine.check_interval, 30) * 1000;

  const timer = setInterval(async () => {
    try {
      await runCheck(machine.id);
    } catch (err: any) {
      console.error(`[Monitoring] Check failed for machine ${machine.id}:`, err.message);
    }
  }, intervalMs);

  pollingTimers.set(machine.id, timer);
  console.log(`[Monitoring] Started polling machine ${machine.id} every ${machine.check_interval}s`);
}

/**
 * Stop polling for a single machine.
 */
export function stopPolling(machineId: string) {
  const timer = pollingTimers.get(machineId);
  if (timer) {
    clearInterval(timer);
    pollingTimers.delete(machineId);
  }
}

/**
 * Update monitoring config for a machine. Called from the controller.
 */
export async function updateMonitoringConfig(
  machineId: string,
  config: { check_command?: string; check_interval?: number; check_enabled?: boolean },
) {
  // Validate command if provided
  if (config.check_command) {
    parseCommand(config.check_command); // throws if invalid
  }

  const updates: Record<string, unknown> = {};
  if (config.check_command !== undefined) updates.check_command = config.check_command || null;
  if (config.check_interval !== undefined) updates.check_interval = Math.max(config.check_interval, 30);
  if (config.check_enabled !== undefined) updates.check_enabled = config.check_enabled;
  updates.updated_at = new Date();

  const [machine] = await db('machines').where({ id: machineId }).update(updates).returning('*');
  if (!machine) throw Object.assign(new Error('Machine not found'), { status: 404 });

  // Restart or stop polling based on enabled state
  if (machine.check_enabled && machine.check_command) {
    startPolling({
      id: machine.id,
      check_command: machine.check_command,
      check_interval: machine.check_interval,
    });
  } else {
    stopPolling(machine.id);
  }

  return machine;
}

/**
 * Initialize monitoring for all enabled machines. Called at server startup.
 */
export async function initMonitoring() {
  try {
    const machines = await db('machines')
      .where({ check_enabled: true })
      .whereNotNull('check_command')
      .select('id', 'check_command', 'check_interval');

    console.log(`[Monitoring] Initializing monitoring for ${machines.length} machine(s)`);

    for (const machine of machines) {
      startPolling({ id: machine.id, check_command: machine.check_command!, check_interval: machine.check_interval });
    }
  } catch (err: any) {
    console.error('[Monitoring] Failed to initialize:', err.message);
  }
}

/**
 * Stop all polling (for graceful shutdown).
 */
export function stopAllPolling() {
  for (const [id] of pollingTimers) {
    stopPolling(id);
  }
  console.log('[Monitoring] All polling stopped');
}

/**
 * Get allowed commands list (for frontend tooltip).
 */
export function getAllowedCommands() {
  return ALLOWED_COMMANDS;
}
