/**
 * Detection of environments where no local browser can be opened.
 *
 * The device authorization flow normally launches a browser on the machine
 * running `init`. On a headless host (a container, a CI runner, an SSH session)
 * that launch either fails or opens the page somewhere nobody is looking, so
 * the flow has to fall back to printing the verification URL for the user to
 * open on a device of their own.
 */

/** Values accepted as "on" for the boolean environment overrides below. */
const TRUTHY_VALUES = new Set(['1', 'true', 'yes', 'on']);

/**
 * Environment variable that forces headless behaviour regardless of what the
 * heuristics below would conclude.
 */
export const NO_BROWSER_ENV_VAR = 'AUTH0_MCP_NO_BROWSER';

function isFlagEnabled(value: string | undefined): boolean {
  return value !== undefined && TRUTHY_VALUES.has(value.trim().toLowerCase());
}

/**
 * Determines whether the current process should avoid opening a local browser.
 *
 * The signals, in order of precedence:
 * 1. `AUTH0_MCP_NO_BROWSER` — explicit opt in, always wins.
 * 2. `CI` — build agents have no interactive browser.
 * 3. `SSH_CONNECTION` / `SSH_TTY` — the browser would open on the remote host
 *    rather than in front of the user driving the session.
 * 4. On Linux and the BSDs, the absence of both `DISPLAY` and `WAYLAND_DISPLAY`
 *    means there is no display server for a browser to attach to.
 *
 * macOS and Windows always have a usable window server when the session is
 * local, so they are only treated as headless via the signals above.
 *
 * @param env - Environment to inspect (defaults to `process.env`)
 * @param platform - Platform identifier (defaults to `process.platform`)
 * @returns True when the verification URL should be printed instead of opened
 */
export function isHeadlessEnvironment(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): boolean {
  if (isFlagEnabled(env[NO_BROWSER_ENV_VAR])) {
    return true;
  }

  if (isFlagEnabled(env.CI)) {
    return true;
  }

  if (env.SSH_CONNECTION || env.SSH_TTY) {
    return true;
  }

  if (platform === 'linux' || platform === 'freebsd' || platform === 'openbsd') {
    return !env.DISPLAY && !env.WAYLAND_DISPLAY;
  }

  return false;
}

/**
 * Resolves whether to open a browser, honouring an explicit choice over detection.
 *
 * @param explicitChoice - Value of `--browser` / `--no-browser`, or undefined when unset
 * @param env - Environment to inspect (defaults to `process.env`)
 * @param platform - Platform identifier (defaults to `process.platform`)
 * @returns True when a browser should be launched locally
 */
export function shouldOpenBrowser(
  explicitChoice?: boolean,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): boolean {
  if (explicitChoice !== undefined) {
    return explicitChoice;
  }

  return !isHeadlessEnvironment(env, platform);
}
