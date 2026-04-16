import { Request, Response, NextFunction } from "express";

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const store: RateLimitStore = {};

// Rate limit configuration
const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS_PER_WINDOW = 10; // Max 10 uploads per 15 minutes per user

/**
 * Rate limiting middleware for file uploads
 */
export function uploadRateLimit(req: Request, res: Response, next: NextFunction) {
  // Get user identifier (from auth middleware or IP)
  const userId = (req as any).user?.userId || req.ip || "anonymous";
  const key = `upload:${userId}`;

  const now = Date.now();
  const record = store[key];

  // Clean up expired records
  if (record && now > record.resetTime) {
    delete store[key];
  }

  const current = store[key];

  if (!current) {
    // First request in window
    store[key] = {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    };
    return next();
  }

  if (current.count >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      message: "Too many upload requests. Please try again later.",
      retryAfter: Math.ceil((current.resetTime - now) / 1000),
    });
  }

  current.count++;
  next();
}

// Cleanup old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const key in store) {
    if (store[key].resetTime < now) {
      delete store[key];
    }
  }
}, 60 * 1000); // Cleanup every minute

