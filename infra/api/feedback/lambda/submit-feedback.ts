import { createLambdaFunction } from "../../../utils";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

export const createSubmitFeedbackLambda = (role: aws.iam.Role) => {
    return createLambdaFunction({
        functionName: "submitFeedbackLambda",
        roleArn: role.arn,
        handler: "submit-feedback.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            "." : new pulumi.asset.FileArchive("../lambda/submit-feedback")
        }),
        environmentVariables: {
            FEEDBACK_TABLE: "DalScooter-Feedback"
        },
        memorySize: 128,
        timeout: 30,
        runtime: "python3.11"
    }, false);
}