/* ==========================================================================
   DeskGrid — Express + Vite 统一服务与安全代理网关
   职责：开发环境挂载 Vite 中间件，生产环境托管 dist/；
         并提供带 SSRF 防护的 /api/proxy 接口解决外部 JSON API 跨域问题。
   ========================================================================== */
import express, { type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// 允许向外部接口转发的请求头白名单，避免透传敏感浏览器内部头
const ALLOWED_HEADER_KEYS = new Set([
  'accept',
  'content-type',
  'authorization',
  'x-api-key',
  'user-agent',
]);

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 响应体上限 2 MB，防止内存被大响应打爆
const PROXY_TIMEOUT_MS = 10_000; // 上游请求超时 10 秒

/** 判断 IP（IPv4/IPv6 及 IPv4-mapped）是否属于内网、回环、链路本地或保留地址 */
function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
    if (normalized.startsWith('fe80') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) return true; // link-local
    if (normalized.startsWith('ff')) return true; // multicast
    if (normalized.startsWith('::ffff:')) {
      return isPrivateIp(normalized.slice(7));
    }
    return false;
  }
  return true;
}

/** 校验目标 URL 为合法公网 http/https 地址，并通过 DNS 解析二次拦截内网指向（防 SSRF） */
async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('接口 URL 格式不正确');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('仅允许 http:// 或 https:// 协议');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL 中不允许包含账号或密码');
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('出于安全限制，不允许代理访问内网或本地地址');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('出于安全限制，不允许代理访问私有 IP 地址');
    }
    return parsed;
  }
  const addresses = await dns.lookup(host, { all: true });
  if (!addresses.length) {
    throw new Error('无法解析目标域名');
  }
  for (const entry of addresses) {
    if (isPrivateIp(entry.address)) {
      throw new Error('出于安全限制，目标域名指向了私有或本地网络地址');
    }
  }
  return parsed;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // 安全加固的去跨域 JSON 代理：仅允许同源前端显式带标识头调用
  app.post('/api/proxy', async (req: Request, res: Response) => {
    const xReq = String(req.headers['x-requested-with'] || '');
    if (xReq !== 'DeskGrid') {
      res.status(403).json({ ok: false, error: '请求校验未通过（缺少标识头）' });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const method = String(body.method || 'GET').toUpperCase() === 'POST' ? 'POST' : 'GET';
    const rawHeaders = body.headers && typeof body.headers === 'object' ? body.headers : {};
    const reqPayload = typeof body.body === 'string' ? body.body : '';

    if (!rawUrl) {
      res.status(400).json({ ok: false, error: '缺少目标接口 URL' });
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = await assertSafePublicUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : '目标地址不合法',
      });
      return;
    }

    const outHeaders: Record<string, string> = { Accept: 'application/json' };
    for (const [k, v] of Object.entries(rawHeaders)) {
      const lower = k.toLowerCase();
      if (ALLOWED_HEADER_KEYS.has(lower) && typeof v === 'string' && v.length <= 2048) {
        outHeaders[k] = v;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROXY_TIMEOUT_MS);

    try {
      const upstream = await fetch(targetUrl.toString(), {
        method,
        headers: outHeaders,
        body: method === 'POST' && reqPayload ? reqPayload : undefined,
        redirect: 'error',
        signal: controller.signal,
      });

      const contentLen = Number(upstream.headers.get('content-length') || 0);
      if (contentLen > MAX_RESPONSE_BYTES) {
        res.status(413).json({ ok: false, error: '目标接口响应体积超过 2MB 限制' });
        return;
      }

      const rawText = await upstream.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_RESPONSE_BYTES) {
        res.status(413).json({ ok: false, error: '目标接口响应体积超过 2MB 限制' });
        return;
      }

      if (!upstream.ok) {
        res.status(200).json({
          ok: false,
          status: upstream.status,
          error: `上游接口返回 HTTP ${upstream.status} ${upstream.statusText || ''}`.trim(),
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(200).json({
          ok: false,
          status: upstream.status,
          error: `响应内容不是合法 JSON（前 100 字：${rawText.slice(0, 100)}）`,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        status: upstream.status,
        payload: parsed,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const isRedirect = err instanceof Error && /redirect/i.test(err.message);
      res.status(isAbort ? 504 : 502).json({
        ok: false,
        error: isAbort
          ? '上游接口请求超时（超过 10 秒）'
          : isRedirect
            ? '目标接口发生了重定向，出于安全原因已阻止跳转'
            : '代理请求失败，请检查目标接口地址是否可访问',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[DeskGrid] server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[DeskGrid] failed to start server:', err);
  process.exit(1);
});
