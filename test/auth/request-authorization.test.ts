import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import keytar from '@github/keytar';

// Mock all dependencies before importing the module
vi.mock('@github/keytar');
vi.mock('open', () => ({
  default: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/utils/terminal', () => ({
  startSpinner: vi.fn(),
  stopSpinner: vi.fn(),
  getTenantFromToken: vi.fn().mockReturnValue('test-tenant.auth0.com'),
  cliOutput: vi.fn(),
  promptForBrowserPermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/utils/logger', () => ({
  log: vi.fn(),
  logError: vi.fn(),
}));

// Import the module after mocking
import open from 'open';
import { requestAuthorization } from '../../src/auth/device-auth-flow';
import { promptForBrowserPermission, cliOutput } from '../../src/utils/terminal';

const mockDeviceCodeResponse = {
  device_code: 'mock-device-code',
  user_code: 'MOCK-CODE',
  verification_uri_complete: 'https://auth0.auth0.com/activate?user_code=MOCK-CODE',
  expires_in: 900,
  interval: 5,
};

const mockTokenResponse = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 86400,
};

describe('requestAuthorization interaction option', () => {
  let originalFetch: typeof global.fetch;
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // Save original fetch and replace with mock
    originalFetch = global.fetch;
    mockFetch = vi.fn();
    global.fetch = mockFetch as unknown as typeof global.fetch;

    // Reset all mocks
    vi.clearAllMocks();

    // Setup keytar mock
    vi.mocked(keytar.setPassword).mockResolvedValue();
  });

  afterEach(() => {
    // Restore original fetch
    global.fetch = originalFetch;
  });

  const setupSuccessfulAuthFlow = () => {
    // Mock device code request
    mockFetch.mockResolvedValueOnce({
      json: vi.fn().mockResolvedValue(mockDeviceCodeResponse),
    });
    // Mock token exchange - return successful token
    mockFetch.mockResolvedValueOnce({
      json: vi.fn().mockResolvedValue(mockTokenResponse),
    });
  };

  it('should call promptForBrowserPermission when interaction is true', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], true, true);

    expect(promptForBrowserPermission).toHaveBeenCalledTimes(1);
  });

  it('should NOT call promptForBrowserPermission when interaction is false', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], false, true);

    expect(promptForBrowserPermission).not.toHaveBeenCalled();
  });

  it('should call promptForBrowserPermission by default (interaction defaults to true)', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], undefined, true);

    expect(promptForBrowserPermission).toHaveBeenCalledTimes(1);
  });
});

describe('requestAuthorization browser option', () => {
  let originalFetch: typeof global.fetch;
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    originalFetch = global.fetch;
    mockFetch = vi.fn();
    global.fetch = mockFetch as unknown as typeof global.fetch;
    vi.clearAllMocks();
    vi.mocked(keytar.setPassword).mockResolvedValue();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  const setupSuccessfulAuthFlow = () => {
    mockFetch.mockResolvedValueOnce({
      json: vi.fn().mockResolvedValue(mockDeviceCodeResponse),
    });
    mockFetch.mockResolvedValueOnce({
      json: vi.fn().mockResolvedValue(mockTokenResponse),
    });
  };

  const printedOutput = () =>
    vi
      .mocked(cliOutput)
      .mock.calls.map(([message]) => message)
      .join('');

  it('should not open a browser or prompt when browser is false', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], true, false);

    expect(open).not.toHaveBeenCalled();
    expect(promptForBrowserPermission).not.toHaveBeenCalled();
  });

  it('should print the verification URL and user code when browser is false', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], true, false);

    const output = printedOutput();
    expect(output).toContain(mockDeviceCodeResponse.verification_uri_complete);
    expect(output).toContain(mockDeviceCodeResponse.user_code);
  });

  it('should still exchange the device code for a token when browser is false', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], true, false);

    expect(keytar.setPassword).toHaveBeenCalledWith(
      'auth0-mcp',
      'AUTH0_TOKEN',
      mockTokenResponse.access_token
    );
  });

  it('should open a browser when browser is true', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], true, true);

    expect(open).toHaveBeenCalledWith(mockDeviceCodeResponse.verification_uri_complete);
  });

  it('should print the URL as a fallback even when the browser opens', async () => {
    setupSuccessfulAuthFlow();

    await requestAuthorization(['read:users'], true, true);

    expect(open).toHaveBeenCalled();
    expect(printedOutput()).toContain(mockDeviceCodeResponse.verification_uri_complete);
  });

  it('should fall back to printing the URL when the browser fails to open', async () => {
    setupSuccessfulAuthFlow();
    vi.mocked(open).mockRejectedValueOnce(new Error('no display'));

    await requestAuthorization(['read:users'], true, true);

    const output = printedOutput();
    expect(output).toContain(mockDeviceCodeResponse.verification_uri_complete);
  });
});
