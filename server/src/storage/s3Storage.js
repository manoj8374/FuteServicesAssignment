// Stores original uploaded files in a private S3 bucket.
//
// Credentials are never in the code. The AWS SDK finds them itself:
//   * on EC2: from the instance's IAM role (no keys anywhere);
//   * locally: from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY in .env.
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { NotFoundError, StorageError } from '../utils/errors.js';

export function createS3Storage({ bucket, region }) {
  const client = new S3Client({ region });

  return {
    description: `S3 bucket "${bucket}" (${region})`,

    async save(key, buffer, contentType) {
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: buffer,
            ContentType: contentType,
            ServerSideEncryption: 'AES256', // encrypted at rest
          })
        );
      } catch (err) {
        console.error(`[storage] S3 upload failed for ${key}:`, err.name, err.message);
        throw new StorageError();
      }
    },

    // Resolves to a readable stream of the file's bytes.
    async openReadStream(key) {
      try {
        const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        return result.Body;
      } catch (err) {
        if (err.name === 'NoSuchKey') throw new NotFoundError('Original file');
        console.error(`[storage] S3 download failed for ${key}:`, err.name, err.message);
        throw new StorageError('The file could not be read from storage. Please try again.');
      }
    },

    // Best effort: used to clean up when the database write fails.
    async remove(key) {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      } catch (err) {
        console.error(`[storage] S3 delete failed for ${key}:`, err.name, err.message);
      }
    },
  };
}
