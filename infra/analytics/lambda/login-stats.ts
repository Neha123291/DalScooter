import { createLambdaFunction } from "../../utils";
import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createLoginStatsLambda = (role: aws.iam.Role, layers: pulumi.Input<string>[]) => {
    return createLambdaFunction(
        {
            roleArn: role.arn,
            functionName: "LoginStats",
            handler: "login-stats.lambda_handler",
            layers: layers,
            code: new pulumi.asset.AssetArchive({
                ".": new pulumi.asset.FileArchive("../lambda/login-stats"),
            }),
            environmentVariables: {
                LOGIN_STATS_TABLE: "DalScooter-LoginStats",
                GOOGLE_SHEET_ID: "1IY_ftJ0yKmJyojA14-Iu5cnV_IVpaUsf9LAkw62eGho",
            },
            memorySize: 128,
            timeout: 30,
            runtime: "python3.11",
        },
        false,
    );
}