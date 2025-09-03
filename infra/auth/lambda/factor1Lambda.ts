import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createFactor1Lambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    userPool: aws.cognito.UserPool,
    userPoolClient: aws.cognito.UserPoolClient,
    notificationsTopic: aws.sns.Topic,
    usersTable: aws.dynamodb.Table,
    sessionsTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-factor1-auth", {
        name: "dalscooter-factor1-auth",
        runtime: aws.lambda.Runtime.Python3d9,  // Revert to working version
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/factor1")
        }),
        environment: {
            variables: {
                // Required environment variables
                USERS_TABLE_NAME: usersTable.name,
                SESSIONS_TABLE_NAME: sessionsTable.name,
                USER_POOL_ID: userPool.id,
                CLIENT_ID: userPoolClient.id,
                USER_POOL_CLIENT_ID: userPoolClient.id, // Alternative name for compatibility
                SNS_TOPIC_ARN: notificationsTopic.arn
            }
        },
        timeout: 30,
        memorySize: 256,  // Revert to working size
        tags: {
            Environment: "dev",
            Project: "dalscooter",
            Function: "factor1-auth"
        }
    });
}