import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createSignupLambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    userPool: aws.cognito.UserPool,
    notificationsTopic: aws.sns.Topic,
    usersTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-signup", {
        name: "dalscooter-signup",
        runtime: aws.lambda.Runtime.Python3d9,  // Revert to working version
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/signup")
        }),
        environment: {
            variables: {
                // Required environment variables
                USERS_TABLE_NAME: usersTable.name,
                USER_POOL_ID: userPool.id,
                SNS_TOPIC_ARN: notificationsTopic.arn
            }
        },
        timeout: 30,
        memorySize: 256,  // Revert to working size
        tags: {
            Environment: "dev",
            Project: "dalscooter",
            Function: "signup"
        }
    });
}