import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import * as path from 'node:path';
import * as fs from 'node:fs';

/**
 * Public route to serve board images (no auth required).
 * Registered at /api/v1/boards/:boardId/images/:filename
 */
export const boardImagesRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.get('/:boardId/images/:filename', async (request, reply) => {
    const { boardId, filename } = request.params as { boardId: string; filename: string };

    // Prevent path traversal
    const sanitizedFilename = path.basename(filename);
    const filePath = path.join(app.env.UPLOAD_DIR, 'boards', boardId, sanitizedFilename);

    try {
      await fs.promises.access(filePath);
    } catch {
      return reply.status(404).send({ message: 'Imagem não encontrada' });
    }

    const ext = sanitizedFilename.split('.').pop();
    const mimeMap: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };
    const mime = mimeMap[ext || ''] || 'application/octet-stream';

    reply.header('Content-Type', mime);
    reply.header('Cache-Control', 'public, max-age=31536000, immutable');

    const stream = fs.createReadStream(filePath);
    return reply.send(stream);
  });
};
