import jwt from "jsonwebtoken";

export interface TokenPayload {
  userId: number;
  role: string;
}

// Sign a token that expires in 7 days.
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET as string, { expiresIn: "7d" });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, process.env.JWT_SECRET as string) as TokenPayload;
}