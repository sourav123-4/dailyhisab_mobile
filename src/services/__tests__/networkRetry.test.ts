import { withNetworkRetry } from '../../utils/networkRetry';

const netErr = () => Object.assign(new Error('Firebase: Error (auth/network-request-failed).'), { code: 'auth/network-request-failed' });

describe('withNetworkRetry', () => {
  it('retries a network failure and returns the later success', async () => {
    let calls = 0;
    const run = async () => {
      calls += 1;
      if (calls === 1) throw netErr();
      return 'ok';
    };
    await expect(withNetworkRetry(run, [1, 1])).resolves.toBe('ok');
    expect(calls).toBe(2);
  });

  it('does not retry other errors', async () => {
    let calls = 0;
    const run = async () => {
      calls += 1;
      throw Object.assign(new Error('wrong password'), { code: 'auth/wrong-password' });
    };
    await expect(withNetworkRetry(run, [1, 1])).rejects.toThrow('wrong password');
    expect(calls).toBe(1);
  });

  it('gives up after the last wait', async () => {
    let calls = 0;
    const run = async () => {
      calls += 1;
      throw netErr();
    };
    await expect(withNetworkRetry(run, [1, 1])).rejects.toThrow();
    expect(calls).toBe(3);
  });

  it('times out an attempt that never answers, then retries it', async () => {
    let calls = 0;
    const run = () => {
      calls += 1;
      return calls === 1 ? new Promise<string>(() => {}) : Promise.resolve('ok');
    };
    await expect(withNetworkRetry(run, [1], 20)).resolves.toBe('ok');
    expect(calls).toBe(2);
  });

  it('fails with auth/timeout when every attempt hangs', async () => {
    const run = () => new Promise<string>(() => {});
    await expect(withNetworkRetry(run, [1], 20)).rejects.toMatchObject({ code: 'auth/timeout' });
  });
});
