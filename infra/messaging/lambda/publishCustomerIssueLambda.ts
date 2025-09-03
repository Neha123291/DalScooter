import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createPublishCustomerIssueLambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    customerIssuesTopic: aws.sns.Topic,
    messageLogsTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-publish-customer-issue", {
        name: "dalscooter-publish-customer-issue",
        runtime: aws.lambda.Runtime.Python3d12,
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("./lambda/publish_customer_issue")
        }),
        environment: {
            variables: {
                SNS_TOPIC_ARN: customerIssuesTopic.arn,
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "production"
            }
        },
        timeout: 30,
        memorySize: 256,
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Function: "publish-customer-issue"
        }
    });
}
