import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "./auth";
import { sanitizeForLogging } from "../services/fileSecurity";

interface AuditLogEntry {
  timestamp: Date;
  userId?: string;
  action: string;
  resource: string;
  ip?: string;
  userAgent?: string;
  success: boolean;
  error?: string;
}

// In production, this should be stored in a database or logging service
const auditLogs: AuditLogEntry[] = [];

/**
 * Audit logging middleware for sensitive operations
 */
export function auditLog(action: string, resource: string) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const originalSend = res.send.bind(res);
    const startTime = Date.now();

    res.send = function (body: any) {
      const duration = Date.now() - startTime;
      const success = res.statusCode >= 200 && res.statusCode < 400;

      const logEntry: AuditLogEntry = {
        timestamp: new Date(),
        userId: req.user?.userId,
        action,
        resource,
        ip: req.ip || req.headers["x-forwarded-for"] as string || "unknown",
        userAgent: req.headers["user-agent"],
        success,
        error: success ? undefined : body?.message || `HTTP ${res.statusCode}`,
      };

      auditLogs.push(logEntry);

      // Log to console (in production, use a proper logging service)
      console.log(`[AUDIT] ${action} ${resource} - User: ${logEntry.userId} - Success: ${success} - IP: ${logEntry.ip}`);

      // Keep only last 1000 entries in memory (in production, use database)
      if (auditLogs.length > 1000) {
        auditLogs.shift();
      }

      return originalSend(body);
    };

    next();
  };
}

/**
 * Get audit logs (admin only - should be protected)
 */
export function getAuditLogs(userId?: string, limit = 100): AuditLogEntry[] {
  let logs = [...auditLogs].reverse(); // Most recent first

  if (userId) {
    logs = logs.filter((log) => log.userId === userId);
  }

  return logs.slice(0, limit);
}

