import { join } from 'path';
import { unlink } from 'fs/promises';

/** Stockage des fichiers envoyés : Cloudflare R2 si configuré, sinon disque local. */
export const USE_R2 = !!(
  process.env.R2_ACCOUNT_ID &&
  process.env.R2_ACCESS_KEY_ID &&
  process.env.R2_SECRET_ACCESS_KEY &&
  process.env.R2_BUCKET_NAME &&
  process.env.R2_PUBLIC_URL
);

export const UPLOAD_DIR = join(process.cwd(), 'uploads');

let s3Client: import('@aws-sdk/client-s3').S3Client | null = null;
export async function getS3() {
  if (!s3Client) {
    const { S3Client } = await import('@aws-sdk/client-s3');
    s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return s3Client;
}

/**
 * Nom du fichier stocké si `url` désigne un de nos uploads, sinon null.
 * Seuls les noms générés par le serveur (lettres, chiffres, tirets, un point)
 * sont acceptés : impossible de sortir du dossier d'uploads.
 */
export function storedFileName(url: string | null | undefined): string | null {
  if (typeof url !== 'string') return null;
  const local = /^\/uploads\/([\w-]+\.[a-z0-9]+)$/i.exec(url);
  if (local) return local[1];
  const r2 = process.env.R2_PUBLIC_URL?.replace(/\/+$/, '');
  if (r2 && url.startsWith(`${r2}/uploads/`)) {
    const name = url.slice(r2.length + '/uploads/'.length);
    if (/^[\w-]+\.[a-z0-9]+$/i.test(name)) return name;
  }
  return null;
}

/** Supprime définitivement un fichier envoyé (sans erreur s'il n'existe plus). */
export async function deleteStoredFile(url: string): Promise<boolean> {
  const name = storedFileName(url);
  if (!name) return false;
  try {
    if (USE_R2) {
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      const s3 = await getS3();
      await s3.send(
        new DeleteObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: `uploads/${name}`,
        }),
      );
    } else {
      await unlink(join(UPLOAD_DIR, name));
    }
    return true;
  } catch {
    return false;
  }
}
