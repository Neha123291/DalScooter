import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createFactor3Lambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    notificationsTopic: aws.sns.Topic,
    sessionsTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-factor3-auth", {
        name: "dalscooter-factor3-auth",
        runtime: aws.lambda.Runtime.Python3d9,
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/factor3")
        }),
        environment: {
            variables: {
                // Required environment variables
                SESSIONS_TABLE_NAME: sessionsTable.name,
                SNS_TOPIC_ARN: notificationsTopic.arn
            }
        },
        timeout: 30,
        memorySize: 256,
        tags: {
            Environment: "dev",
            Project: "dalscooter",
            Function: "factor3-auth"
        }
    });
}