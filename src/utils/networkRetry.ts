const isNetworkError = (err: any) =>
  err?.code === 'auth/network-request-failed' ||
  err?.code === 'auth/timeout' ||
  /network-request-failed|network request failed|timeout|ETIMEDOUT|ENOTFOUND/i.test(String(err?.message || ''));

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Runs a sign-in call again when the network fails. On some Wi-Fi networks the first request after
 * the app starts times out (slow DNS / IPv6 lookups) and the next one works, so a failed attempt is
 * retried after each wait (1.5 s, then 3 s) before the error is shown. Other errors are not retried.
 */
export async function withNetworkRetry<T>(run: () => Promise<T>, waits = [1500, 3000]): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (err) {
      if (!isNetworkError(err) || attempt >= waits.length) throw err;
      await wait(waits[attempt]);
    }
  }
}
