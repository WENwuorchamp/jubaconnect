import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express, { Router, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';
import { BadRequestError } from '../../utils/errors';

export const uploadsRouter = Router();

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

function hasValidMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (mimeType === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

function parseSingleMultipartFile(
  rawBody: Buffer,
  contentType: string
): { originalName: string; mimeType: string; data: Buffer } | null {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) return null;

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const delimiter = Buffer.from(`--${boundary}`);
  const headerSep = Buffer.from('\r\n\r\n');

  let pos = rawBody.indexOf(delimiter);
  while (pos !== -1) {
    const partStart = pos + delimiter.length;
    if (rawBody.subarray(partStart, partStart + 2).toString('ascii') === '--') {
      break;
    }

    const nextPos = rawBody.indexOf(delimiter, partStart);
    if (nextPos === -1) break;

    const part = rawBody.subarray(partStart + 2, nextPos - 2); // strip leading/trailing CRLF
    const sepIndex = part.indexOf(headerSep);
    if (sepIndex !== -1) {
      const headersText = part.subarray(0, sepIndex).toString('utf8');
      const filenameMatch = headersText.match(/filename="([^"]+)"/i);
      if (filenameMatch) {
        const mimeMatch = headersText.match(/content-type:\s*([^\r\n;]+)/i);
        const mimeType = (mimeMatch ? mimeMatch[1] : 'application/octet-stream').trim().toLowerCase();
        const data = part.subarray(sepIndex + 4);
        return { originalName: path.basename(filenameMatch[1]), mimeType, data };
      }
    }
    pos = nextPos;
  }

  return null;
}

/**
 * POST /api/v1/uploads
 * Zero-dependency authenticated secure file upload (JPG, PNG, WebP, PDF up to 5MB)
 * with MIME allowlist and magic-byte verification.
 */
uploadsRouter.post(
  '/',
  authenticate,
  express.raw({ type: 'multipart/form-data', limit: '6mb' }),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const contentType = req.headers['content-type'] || '';
      if (!contentType.toLowerCase().includes('multipart/form-data') || !Buffer.isBuffer(req.body)) {
        return next(BadRequestError('Expected multipart/form-data upload in field "file"'));
      }

      const parsed = parseSingleMultipartFile(req.body, contentType);
      if (!parsed) {
        return next(BadRequestError('No file found in multipart upload payload'));
      }

      if (parsed.data.length === 0 || parsed.data.length > MAX_FILE_BYTES) {
        return next(BadRequestError('File must be between 1 byte and 5 MB'));
      }

      const ext = MIME_TO_EXT[parsed.mimeType];
      if (!ext) {
        return next(BadRequestError('Only JPG, PNG, WebP images and PDF documents are allowed'));
      }

      if (!hasValidMagicBytes(parsed.data, parsed.mimeType)) {
        return next(BadRequestError('File content does not match the declared file type'));
      }

      const safeFilename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      await fs.promises.writeFile(path.join(UPLOAD_DIR, safeFilename), parsed.data);

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      return res.status(201).json({
        success: true,
        data: {
          filename: safeFilename,
          originalName: parsed.originalName,
          mimeType: parsed.mimeType,
          size: parsed.data.length,
          url: `${baseUrl}/uploads/${safeFilename}`,
          relativeUrl: `/uploads/${safeFilename}`,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);
