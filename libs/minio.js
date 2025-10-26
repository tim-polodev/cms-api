import fs from "fs";
import * as Minio from "minio";

// Create a function to get or initialize the MinIO client
let minioClientInstance = null;

export function getMinioClient() {
    // If we already have an instance, return it
    if (minioClientInstance) {
        return minioClientInstance;
    }

    // Get MinIO configuration from environment
    const {MINIO_AK, MINIO_SK, MINIO_SSL_ENABLED, MINIO_ENDPOINT} = process.env;

    // Check if all required configuration is available
    if (!MINIO_AK || !MINIO_SK || !MINIO_ENDPOINT) {
        console.log("MinIO configuration not found or incomplete. MinIO client will not be initialized.");
        return null;
    }

    // Initialize the client if all configuration is available
    minioClientInstance = new Minio.Client({
        endPoint: MINIO_ENDPOINT,
        // port: Number(MINIO_PORT) || 9000,
        useSSL: MINIO_SSL_ENABLED === "true", // Set to true if using HTTPS
        accessKey: MINIO_AK,
        secretKey: MINIO_SK,
        // region: "us-east-1",
    });

    return minioClientInstance;
}

export async function checkMinIOBucketConnection(bucketName) {
    const minioClient = getMinioClient();
    if (!minioClient) {
        console.log(`MinIO client not initialized. Skipping bucket check for: ${bucketName}`);
        return false;
    }

    try {
        const exists = await minioClient.bucketExists(bucketName);
        if (exists) {
            console.log(`Connected to MinIO bucket: ${bucketName}`);
            return true;
        } else {
            throw new Error(`Can't connect to MinIO bucket ${bucketName}`);
        }
    } catch (error) {
        console.error("[checkMinIOBucketConnection] error:", error);
        return false;
    }
}

/**
 * @description Generate presigned url for uploading files directly to OBS bucket
 * @param {string} bucketName
 * @param {string} fileKey
 * @param {number} expiry Expire time in seconds, default is 5 minutes (300 seconds)
 */
export async function generatePresignedUrl(
    bucketName,
    fileKey,
    expiry = Number(process.env.MINIO_PRESIGNED_UPLOAD_URL_EXPIRE_TIME),
) {
    const minioClient = getMinioClient();
    if (!minioClient) {
        throw new Error("MinIO client not initialized. Cannot generate presigned URL.");
    }

    return await minioClient.presignedPutObject(
        bucketName,
        fileKey,
        expiry,
        (err, presignedUrl) => {
            if (err) {
                throw err;
            }
            return presignedUrl;
        },
    );
}

// Function to get an object from a MinIO bucket
async function getObject(bucketName, fileKey, downloadPath) {
    const minioClient = getMinioClient();
    if (!minioClient) {
        throw new Error("MinIO client not initialized. Cannot get object.");
    }

    try {
        // Get the object and save it locally
        const objectStream = await minioClient.getObject(bucketName, fileKey);
        const fileStream = fs.createWriteStream(downloadPath);

        objectStream.pipe(fileStream);

        fileStream.on("finish", () => {
            console.log(
                `Object "${fileKey}" downloaded successfully to "${downloadPath}".`,
            );
        });

        fileStream.on("error", (err) => {
            console.error("Error writing to file:", err);
        });
    } catch (err) {
        console.error("Error getting object:", err);
    }
}

// Function to upload an object to a MinIO bucket
export async function uploadObject(bucketName, fileKey, filePath) {
    const minioClient = getMinioClient();
    if (!minioClient) {
        throw new Error("MinIO client not initialized. Cannot upload object.");
    }

    try {
        // Check if the bucket exists
        const bucketExists = await minioClient.bucketExists(bucketName);
        if (!bucketExists) {
            throw new Error(`Bucket ${bucketName} does not exist.`);
        }
        // Read the file as a stream
        const fileStream = fs.createReadStream(filePath);
        const fileStat = fs.statSync(filePath);
        // Upload the file
        await minioClient.putObject(bucketName, fileKey, fileStream, fileStat.size);
        console.log(`File "${fileKey}" uploaded successfully to bucket "${bucketName}".`);
    } catch (err) {
        console.error("Error uploading file:", err);
    }
}

// Function to upload all files in a folder to MinIO under a specific path
export async function uploadFolderToMinio(bucketName, localFolderPath, minioBasePath = "") {
    const minioClient = getMinioClient();
    if (!minioClient) {
        throw new Error("MinIO client not initialized. Cannot upload folder.");
    }

    const path = await import('path');
    const walkSync = (dir, filelist = []) => {
        fs.readdirSync(dir).forEach(file => {
            const filepath = path.default.join(dir, file);
            if (fs.statSync(filepath).isDirectory()) {
                walkSync(filepath, filelist);
            } else {
                filelist.push(filepath);
            }
        });
        return filelist;
    };
    const files = walkSync(localFolderPath);
    for (const filePath of files) {
        // Get the relative path from the local folder
        const relativePath = path.default.relative(localFolderPath, filePath);
        // Construct the destination path in MinIO
        const minioPath = minioBasePath ? path.default.join(minioBasePath, relativePath) : relativePath;
        // Use forward slashes for MinIO paths
        const minioKey = minioPath.split(path.default.sep).join("/");
        await uploadObject(bucketName, minioKey, filePath);
    }
}

// Function to move all files under a fileKey from one bucket to another
export async function moveFilesBetweenBuckets(sourceBucket, destinationBucket, fileKeyPrefix) {
    const minioClient = getMinioClient();
    if (!minioClient) {
        throw new Error("MinIO client not initialized. Cannot move files between buckets.");
    }

    try {
        // List all objects with the given prefix in the source bucket.
        const objectsStream = minioClient.listObjectsV2(sourceBucket, fileKeyPrefix, true);
        const filesToProcess = [];
        for await (const obj of objectsStream) {
            // Ensure that obj and obj.name are valid
            if (obj && obj.name) {
                filesToProcess.push(obj.name); // Store only names
            }
        }

        if (filesToProcess.length === 0) {
            console.log(`No files found with prefix "${fileKeyPrefix}" in bucket "${sourceBucket}". Nothing to move.`);
            return; // Indicate that no operation was performed
        }

        // --- Step 1: Copy all files ---
        const copyPromises = filesToProcess.map(sourceFileKey => {
            let destinationFileKey = sourceFileKey;
            return (async () => {
                const objectStream = await minioClient.getObject(sourceBucket, sourceFileKey);
                await minioClient.putObject(destinationBucket, destinationFileKey, objectStream);
            })();
        });

        await Promise.all(copyPromises);
        console.log(`Successfully copied ${filesToProcess.length} files matching prefix "${fileKeyPrefix}" from bucket "${sourceBucket}" to bucket "${destinationBucket}".`);

        // --- Step 2: Delete all files from source if copy was successful ---
        const deletePromises = filesToProcess.map(sourceFileKey => {
            return minioClient.removeObject(sourceBucket, sourceFileKey);
        });

        await Promise.all(deletePromises);
        console.log(`Successfully deleted ${filesToProcess.length} files matching prefix "${fileKeyPrefix}" from bucket "${sourceBucket}".`);
        console.log(`All files with prefix "${fileKeyPrefix}" were successfully moved from bucket "${sourceBucket}" to bucket "${destinationBucket}".`);

    } catch (err) {
        console.error(`Error moving files with prefix "${fileKeyPrefix}" from bucket "${sourceBucket}" to "${destinationBucket}":`, err);
        throw err; // Re-throw to allow caller to handle
    }
}
