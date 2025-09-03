import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createFranchiseResponseLambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    messageLogsTable: aws.dynamodb.Table,
    notificationsTopic: aws.sns.Topic
) {
    return new aws.lambda.Function("dalscooter-franchise-response", {
        name: "dalscooter-franchise-response",
        runtime: aws.lambda.Runtime.Python3d12,
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("./lambda/franchise-response")
        }),
        environment: {
            variables: {
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                USERS_TABLE: "dalscooter-users", // Add missing USERS_TABLE
                CUSTOMER_NOTIFICATIONS_TOPIC: notificationsTopic.arn,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "production"
            }
        },
        timeout: 60,
        memorySize: 256,
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Function: "franchise-response"
        }
    });
}
