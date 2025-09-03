import * as aws from "@pulumi/aws";

export const createLambdaLayer = (name: string, s3Bucket: aws.s3.Bucket, s3Key: string) => {
    return new aws.lambda.LayerVersion(name, {
        layerName: name,
        description: `Layer for ${name}`,
        compatibleRuntimes: ["python3.11"],
        s3Bucket: s3Bucket.bucket,
        s3Key: s3Key,
    });
}