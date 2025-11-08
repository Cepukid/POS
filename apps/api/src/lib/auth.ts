import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from './db'

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key'

export interface JWTPayload {
  userId: string
  email: string
  type: 'user' | 'staff'
  tenantId?: string
  staffId?: string
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' })
}

export function verifyToken(token: string): JWTPayload {
  return jwt.verify(token, JWT_SECRET) as JWTPayload
}

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, 10)
}

export async function verifyPin(pin: string, hashedPin: string): Promise<boolean> {
  return bcrypt.compare(pin, hashedPin)
}

export async function getUserById(userId: string) {
  return db.user.findUnique({
    where: { id: userId },
    include: {
      plan: true,
      tenants: true,
    },
  })
}

export async function getStaffById(staffId: string) {
  return db.staff.findUnique({
    where: { id: staffId },
    include: {
      tenant: true,
    },
  })
}