import { Request, Response, NextFunction } from "express";
import { verifyToken, TokenPayload } from "./token";

export interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

// Requires a valid "Authorization: Bearer <token>" header.
export function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    req.auth = verifyToken(header.slice(7));
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Allows only users whose role is ADMIN. Use after authenticate.
export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin access required" });
  }
  return next();
}