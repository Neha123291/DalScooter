import { createLambdaFunction } from "../../utils";
import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createFeedbackPolarityLambda = (role: aws.iam.Role, layers: pulumi.Input<string>[]) => {
    return createLambdaFunction({
        roleArn: role.arn,
        functionName: "FeedbackPolarity",
        handler: "feedback-polarity.lambda_handler",
        code: new pulumi.asset.AssetArchive({
                    ".": new pulumi.asset.FileArchive("../lambda/feedback-polarity"),
        }),
        layers: layers,
        environmentVariables: {
            FEEDBACK_POLARITY_TABLE: "DalScooter-FeedbackPolarity",
            FEEDBACK_TABLE: "DalScooter-Feedback",
            FRANCHISE_TABLE: "DalScooter-Franchises",
            GOOGLE_SHEET_CREDENTIALS_FILE: "dalscooter-467321-31515e849515.json",
            GOOGLE_SHEET_ID: "1IY_ftJ0yKmJyojA14-Iu5cnV_IVpaUsf9LAkw62eGho"
        },
        memorySize: 128,
        timeout: 30,
        runtime: "python3.11",
    }, false);
}