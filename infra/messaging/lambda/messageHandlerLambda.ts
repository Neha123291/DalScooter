// Enhanced message handler Lambda for complete DynamoDB integration
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

// Create enhanced message handler Lambda with DynamoDB integration
export function createMessageHandlerLambda(
    messageRole: aws.iam.Role,
    messageThreadsTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table,
    topic: aws.sns.Topic
) {
    return new aws.lambda.Function("dalscooter-message-handler", {
        name: "dalscooter-message-handler",
        runtime: aws.lambda.Runtime.Python3d9,
        role: messageRole.arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/message-handler")
        }),
        environment: {
            variables: {
                MESSAGE_THREADS_TABLE: messageThreadsTable.name,
                USERS_TABLE: usersTable.name,
                SNS_TOPIC_ARN: topic.arn,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "development"
            }
        },
        timeout: 30,
        memorySize: 512
        // tags removed due to insufficient permissions
    });
}
