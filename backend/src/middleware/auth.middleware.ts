
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

interface JwtPayload {
  sub: string;
  email: string;
}

export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.jobtrackr_token;

  // Use a SplitLedger-specific cookie name.
  const authToken = req.cookies?.splitledger_token ?? token;

  if (!authToken) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return;
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    res.status(500).json({
      success: false,
      message: "Authentication configuration error.",
    });
    return;
  }

  try {
    const decoded = jwt.verify(authToken, secret, {
      issuer: "splitledger-api",
      audience: "splitledger-client",
      algorithms: ["HS256"],
    }) as JwtPayload;

    if (!decoded.sub || !decoded.email) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
      return;
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired session.",
    });
  }
}
