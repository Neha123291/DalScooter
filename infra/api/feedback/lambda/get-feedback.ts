import { createLambdaFunction } from "../../../utils";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

export const createGetFeedbackLambda = (role: aws.iam.Role) => {
    return createLambdaFunction({
        functionName: "getFeedbackLambda",
        roleArn: role.arn,
        handler: "get-feedback.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            "." : new pulumi.asset.FileArchive("../lambda/get-feedback")
        }),
        environmentVariables: {
            FEEDBACK_TABLE: "DalScooter-Feedback"
        },
        memorySize: 128,
        timeout: 30,
        runtime: "python3.11"
    }, false);
}