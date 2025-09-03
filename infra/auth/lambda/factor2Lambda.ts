import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createFactor2Lambda(
    labRole: aws.iam.Role | aws.iam.GetRoleResult,
    usersTable: aws.dynamodb.Table,
    sessionsTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-factor2-auth", {
        name: "dalscooter-factor2-auth",
        runtime: aws.lambda.Runtime.Python3d9,
        role: (labRole as aws.iam.Role).arn ?? (labRole as aws.iam.GetRoleResult).arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/factor2")
        }),
        environment: {
            variables: {
                // Required environment variables
                USERS_TABLE_NAME: usersTable.name,
                SESSIONS_TABLE_NAME: sessionsTable.name
            }
        },
        timeout: 30,
        memorySize: 256,
        tags: {
            Environment: "dev",
            Project: "dalscooter",
            Function: "factor2-auth"
        }
    });
}