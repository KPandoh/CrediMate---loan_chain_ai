import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

interface JwtPayload {
  userId: string;
  role: "user" | "admin";
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export function auth(requiredRole: "user" | "admin" | "any" = "any") {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Missing or invalid Authorization header" });
    }

    const token = authHeader.substring("Bearer ".length);
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        throw new Error("JWT_SECRET not configured");
      }
      const decoded = jwt.verify(token, secret) as JwtPayload;
      if (requiredRole !== "any" && decoded.role !== requiredRole) {
        return res.status(403).json({ message: "Forbidden" });
      }
      req.user = decoded;
      next();
    } catch (err) {
      console.error("JWT error", err);
      return res.status(401).json({ message: "Invalid token" });
    }
  };
}
