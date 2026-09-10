import { describe, it, expect } from 'vitest';
import {
  isHeadlessEnvironment,
  shouldOpenBrowser,
  NO_BROWSER_ENV_VAR,
} from '../../src/utils/headless';

// A desktop Linux session: a display server is present, nothing else suggests headless.
const linuxDesktopEnv: NodeJS.ProcessEnv = { DISPLAY: ':0' };

describe('isHeadlessEnvironment', () => {
  describe(NO_BROWSER_ENV_VAR, () => {
    it.each(['1', 'true', 'TRUE', 'yes', 'on', ' true '])(
      'should treat %j as headless even on a desktop session',
      (value) => {
        expect(
          isHeadlessEnvironment({ ...linuxDesktopEnv, [NO_BROWSER_ENV_VAR]: value }, 'linux')
        ).toBe(true);
      }
    );

    it.each(['0', 'false', 'no', ''])('should not treat %j as headless', (value) => {
      expect(
        isHeadlessEnvironment({ ...linuxDesktopEnv, [NO_BROWSER_ENV_VAR]: value }, 'linux')
      ).toBe(false);
    });
  });

  describe('CI', () => {
    it('should treat a CI runner as headless', () => {
      expect(isHeadlessEnvironment({ ...linuxDesktopEnv, CI: 'true' }, 'linux')).toBe(true);
    });

    it('should treat CI=false as not headless', () => {
      expect(isHeadlessEnvironment({ ...linuxDesktopEnv, CI: 'false' }, 'linux')).toBe(false);
    });
  });

  describe('SSH sessions', () => {
    it('should treat SSH_CONNECTION as headless', () => {
      expect(
        isHeadlessEnvironment(
          { ...linuxDesktopEnv, SSH_CONNECTION: '10.0.0.1 22 10.0.0.2 22' },
          'linux'
        )
      ).toBe(true);
    });

    it('should treat SSH_TTY as headless', () => {
      expect(isHeadlessEnvironment({ ...linuxDesktopEnv, SSH_TTY: '/dev/pts/0' }, 'linux')).toBe(
        true
      );
    });

    // The browser would open on the remote host, not in front of the user.
    it('should treat an SSH session into macOS as headless', () => {
      expect(isHeadlessEnvironment({ SSH_TTY: '/dev/ttys000' }, 'darwin')).toBe(true);
    });
  });

  describe('display server detection', () => {
    it('should treat Linux with no DISPLAY or WAYLAND_DISPLAY as headless', () => {
      expect(isHeadlessEnvironment({}, 'linux')).toBe(true);
    });

    it('should treat Linux with DISPLAY as not headless', () => {
      expect(isHeadlessEnvironment({ DISPLAY: ':0' }, 'linux')).toBe(false);
    });

    it('should treat Linux with WAYLAND_DISPLAY as not headless', () => {
      expect(isHeadlessEnvironment({ WAYLAND_DISPLAY: 'wayland-0' }, 'linux')).toBe(false);
    });

    it.each<NodeJS.Platform>(['freebsd', 'openbsd'])(
      'should apply display detection on %s',
      (platform) => {
        expect(isHeadlessEnvironment({}, platform)).toBe(true);
        expect(isHeadlessEnvironment({ DISPLAY: ':0' }, platform)).toBe(false);
      }
    );

    it.each<NodeJS.Platform>(['darwin', 'win32'])(
      'should not apply display detection on %s',
      (platform) => {
        expect(isHeadlessEnvironment({}, platform)).toBe(false);
      }
    );
  });
});

describe('shouldOpenBrowser', () => {
  it('should honour an explicit true on a headless host', () => {
    expect(shouldOpenBrowser(true, {}, 'linux')).toBe(true);
  });

  it('should honour an explicit false on a desktop session', () => {
    expect(shouldOpenBrowser(false, linuxDesktopEnv, 'linux')).toBe(false);
  });

  it('should fall back to detection when no explicit choice is given', () => {
    expect(shouldOpenBrowser(undefined, {}, 'linux')).toBe(false);
    expect(shouldOpenBrowser(undefined, linuxDesktopEnv, 'linux')).toBe(true);
  });
});
