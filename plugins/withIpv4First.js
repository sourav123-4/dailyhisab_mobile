const fs = require('fs');
const path = require('path');
const { withDangerousMod, withMainApplication } = require('expo/config-plugins');

/**
 * Network requests try IPv4 before IPv6, and give up on an address that does not connect within
 * 10 s (then try the next one). Some home routers hand out IPv6 that goes nowhere: without this,
 * sign-in, cloud backup and AI requests on that Wi-Fi waited forever (React Native's HTTP client
 * has no connect timeout by default). One factory covers fetch, XMLHttpRequest and Firestore.
 */

const MARK = '@wellth-ipv4-first';

const kotlin = pkg => `package ${pkg}

// ${MARK}
import android.content.Context
import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider
import java.net.Inet4Address
import java.net.InetAddress
import java.util.concurrent.TimeUnit
import okhttp3.Dns
import okhttp3.OkHttpClient

/** IPv4 addresses first; IPv6 only if there is no IPv4 address or IPv4 fails to connect. */
object Ipv4FirstDns : Dns {
  override fun lookup(hostname: String): List<InetAddress> =
    Dns.SYSTEM.lookup(hostname).sortedBy { if (it is Inet4Address) 0 else 1 }
}

class Ipv4FirstClientFactory(private val context: Context) : OkHttpClientFactory {
  override fun createNewNetworkModuleClient(): OkHttpClient =
    OkHttpClientProvider.createClientBuilder(context)
      .dns(Ipv4FirstDns)
      .connectTimeout(10, TimeUnit.SECONDS)
      .build()
}
`;

function withIpv4First(config) {
  const pkg = config.android?.package;
  if (!pkg) throw new Error('withIpv4First: android.package is not set in app.json');

  config = withDangerousMod(config, [
    'android',
    async cfg => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'Ipv4FirstClientFactory.kt'), kotlin(pkg));
      return cfg;
    },
  ]);

  return withMainApplication(config, cfg => {
    let src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;
    src = src.replace(
      /import com\.facebook\.react\.ReactApplication\n/,
      `import com.facebook.react.ReactApplication\nimport com.facebook.react.modules.network.OkHttpClientProvider\n`,
    );
    src = src.replace(
      /(override fun onCreate\(\) \{\n\s*super\.onCreate\(\)\n)/,
      `$1    // ${MARK}: IPv4 first and a connect timeout for every JS network request\n    OkHttpClientProvider.setOkHttpClientFactory(Ipv4FirstClientFactory(this))\n`,
    );
    if (!src.includes(MARK)) throw new Error('withIpv4First: could not patch MainApplication');
    cfg.modResults.contents = src;
    return cfg;
  });
}

module.exports = withIpv4First;
