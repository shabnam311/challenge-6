import helmet from 'helmet';

/**
 * Enterprise security headers via helmet and custom permissions policies.
 * Strict CSP with ZERO 'unsafe-inline' or 'unsafe-eval'.
 */
export function configureSecurityHeaders() {
  const helmetMiddleware = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: [
          "'self'",
          'https://generativelanguage.googleapis.com',
          'https://*.open-meteo.com'
        ],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    frameguard: { action: 'deny' },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    },
    noSniff: true
  });

  return (req, res, next) => {
    helmetMiddleware(req, res, () => {
      // Additional explicit headers
      res.setHeader(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), screen-wake-lock=()'
      );
      next();
    });
  };
}
