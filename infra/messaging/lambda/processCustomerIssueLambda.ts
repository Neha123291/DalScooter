import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createProcessCustomerIssueLambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    franchiseIssueQueue: aws.sqs.Queue,
    messageLogsTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-process-customer-issue", {
        name: "dalscooter-process-customer-issue",
        runtime: aws.lambda.Runtime.Python3d12,
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("./lambda/process_customer_issue")
        }),
        environment: {
            variables: {
                FRANCHISE_QUEUE_URL: franchiseIssueQueue.url,
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                USERS_TABLE: usersTable.name,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "production"
            }
        },
        timeout: 60,
        memorySize: 256,
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Function: "process-customer-issue"
        }
    });
}
