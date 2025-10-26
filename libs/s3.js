import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
    ListObjectsV2Command
} from "@aws-sdk/client-s3";
import {getSignedUrl} from "@aws-sdk/s3-request-presigner"; // For presigned URLs
import {Upload} from "@aws-sdk/lib-storage"; // For managed uploads

// Configure the AWS Region and S3 client
const {
    AWS_ACCESS_KEY_ID: accessKeyId,
    AWS_SECRET_ACCESS_KEY: secretAccessKey,
    AWS_REGION,
    BUCKET_NAME,
    PRIVATE_BUCKET_NAME
} = process.env
if ([accessKeyId, secretAccessKey, AWS_REGION, BUCKET_NAME].some(config => !config)) {
    throw new Error("S3 configurations missing")
}
const s3Client = new S3Client({
    region: AWS_REGION,
    credentials: {
        accessKeyId,
        secretAccessKey
    }
});


export async function checkS3Connection() {
    try {
        const testPublicBucketCommand = new ListObjectsV2Command({Bucket: BUCKET_NAME, MaxKeys: 1});
        await s3Client.send(testPublicBucketCommand)
        const testPrivateBucketCommand = new ListObjectsV2Command({Bucket: PRIVATE_BUCKET_NAME, MaxKeys: 1});
        await s3Client.send(testPrivateBucketCommand)
        return true
    } catch (error) {
        console.error("[checkS3Connection] error:", error);
        return false
    }
}

/**
 * Generates a presigned URL for uploading a file to an S3 bucket.
 * @param {string} fileKey The key of the file in the S3 bucket.
 * @param {string} bucketName The name of the S3 bucket.
 * @returns {Promise<string|null>} A promise that resolves to the presigned URL, or null if an error occurred.
 */
export async function getUploadPresignedUrl(fileKey, bucketName) {
    try {
        const command = new PutObjectCommand({
            Bucket: bucketName,
            Key: fileKey,
        });
        const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
        return url;
    } catch (error) {
        console.error("[getUploadPresignedUrl] error:", error);
        return null;
    }
}