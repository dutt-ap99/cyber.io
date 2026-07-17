import net from 'node:net';

/**
 * Validates that a URL is safe to fetch from a server-side context.
 * Prevents SSRF by blocking internal, private, and reserved IP addresses and hostnames.
 */
export function validateSafeUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);

    // Only allow http and https protocols
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    const hostname = parsed.hostname;

    // Handle IPv6 hostnames which are enclosed in brackets in the URL
    const cleanHostname = hostname.startsWith('[') && hostname.endsWith(']')
      ? hostname.slice(1, -1)
      : hostname;

    // Block common internal hostnames
    const blockedHostnames = ['localhost', 'metadata.google.internal'];
    if (blockedHostnames.includes(cleanHostname.toLowerCase())) {
      return false;
    }

    // Check if it's an IP address and if it's private/reserved
    const ipType = net.isIP(cleanHostname);
    if (ipType !== 0) {
      if (ipType === 4) {
        return !isPrivateIPv4(cleanHostname);
      } else if (ipType === 6) {
        return !isPrivateIPv6(cleanHostname);
      }
    }

    return true;
  } catch (e) {
    return false;
  }
}

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  return (
    parts[0] === 10 || // 10.0.0.0/8
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || // 172.16.0.0/12
    (parts[0] === 192 && parts[1] === 168) || // 192.168.0.0/16
    (parts[0] === 169 && parts[1] === 254) || // 169.254.0.0/16 (Link-local/APIPA)
    parts[0] === 127 || // 127.0.0.0/8 (Loopback)
    parts[0] === 0      // 0.0.0.0/8
  );
}

function isPrivateIPv6(ip: string): boolean {
  const lowerIp = ip.toLowerCase();
  return (
    lowerIp === '::1' || // Loopback
    lowerIp.startsWith('fc') || // Unique Local Address
    lowerIp.startsWith('fd') || // Unique Local Address
    lowerIp.startsWith('fe8') || // Link-local
    lowerIp.startsWith('fe9') ||
    lowerIp.startsWith('fea') ||
    lowerIp.startsWith('feb')
  );
}

/**
 * Sanitizes a URL for client-side use (e.g. href attributes).
 * Ensures only http/https protocols are used to prevent XSS.
 */
export function sanitizeUrl(url: string | undefined): string {
  if (!url) return 'about:blank';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch (e) {
    // URL parsing failed
  }
  return 'about:blank';
}

/**
 * Sanitizes an HTML string by stripping all HTML tags.
 * Uses DOMParser in browser environments and a regex fallback in Node.js/SSR.
 */
export function sanitizeHtml(html: string | undefined): string {
  if (!html) return '';

  if (typeof window !== 'undefined' && typeof window.DOMParser !== 'undefined') {
    const parser = new window.DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    return doc.body.textContent || '';
  }

  // Fallback for Node.js/SSR environments
  return html.replace(/<\/?[^>]+(>|$)/g, '');
}
