import crypto from "crypto";

// File size limits (in bytes)
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
export const MAX_FILE_SIZE_MB = 10;

// Allowed MIME types for security
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "application/pdf",
];

// Allowed file extensions
export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".pdf"];

/**
 * Validate file before processing
 */
export function validateFile(file: Express.Multer.File): { valid: boolean; error?: string } {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds maximum allowed size of ${MAX_FILE_SIZE_MB}MB`,
    };
  }

  // Check MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return {
      valid: false,
      error: "Invalid file type. Only JPEG, PNG, and PDF files are allowed.",
    };
  }

  // Check file extension
  const ext = file.originalname.toLowerCase().substring(file.originalname.lastIndexOf("."));
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: "Invalid file extension. Only .jpg, .jpeg, .png, and .pdf files are allowed.",
    };
  }

  // Check for empty file
  if (file.size === 0) {
    return {
      valid: false,
      error: "File is empty",
    };
  }

  return { valid: true };
}

/**
 * Generate a secure random filename to prevent enumeration attacks
 */
export function generateSecureFilename(originalName: string, userId: string): string {
  const ext = originalName.substring(originalName.lastIndexOf("."));
  const randomId = crypto.randomBytes(16).toString("hex");
  const timestamp = Date.now();
  return `${userId}/${timestamp}_${randomId}${ext}`;
}

/**
 * Sanitize filename to prevent path traversal attacks
 */
export function sanitizeFilename(filename: string): string {
  // Remove any path components
  const basename = filename.split("/").pop() || filename;
  // Remove any potentially dangerous characters
  return basename.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Hash file content for integrity verification
 */
export function hashFile(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Remove sensitive data from objects before logging
 */
export function sanitizeForLogging(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;

  const sensitiveKeys = [
    "password",
    "passwordHash",
    "token",
    "secret",
    "apiKey",
    "creditCard",
    "ssn",
    "aadhar",
    "pan",
    "bankAccount",
    "ocrText",
    "extractedData",
    "buffer",
  ];

  const sanitized = Array.isArray(obj) ? [...obj] : { ...obj };

  for (const key in sanitized) {
    if (sensitiveKeys.some((sk) => key.toLowerCase().includes(sk.toLowerCase()))) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof sanitized[key] === "object" && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }

  return sanitized;
}

