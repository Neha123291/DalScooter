import { createAnalyticsLambdaRole } from "./roles";
import { createFeedbackPolarityLambda } from "./lambda/feedback-polarity";
import { createLoginStatsLambda } from "./lambda/login-stats";
import { allowEventBridgeInvoke, createAnalyticsEventRule, createAnalyticsEventTarget } from "./event-bridge";
import * as aws from "@pulumi/aws";
import { createLambdaLayer } from "./lambda/create-layer";
import { createGetFeedbackLambda } from "../api/feedback/lambda/get-feedback";


export const configureAnalyticsModule = () => {
    // Create lambda role for authentication service
    const analyticsLambdaRole = createAnalyticsLambdaRole();

    const s3InitBucket = aws.s3.Bucket.get("dalscooter-init", "dalscooter-init");
    // Create Lambda Layer
    const analysisLayer = createLambdaLayer("analysis-layer", s3InitBucket, "lambda_layers/analysis/analysis-layer.zip");
    const gcpLayer = createLambdaLayer("gcp-layer", s3InitBucket, "lambda_layers/gcp/lambda_layer.zip");


    // Creating the lambda functions
    const feedbackPolarityLambda = createFeedbackPolarityLambda(analyticsLambdaRole, [analysisLayer.arn, gcpLayer.arn]);

    const loginStatsLambda = createLoginStatsLambda(analyticsLambdaRole, [gcpLayer.arn]);


    // Creating event-bridge resources

    const analyticsEventRule = createAnalyticsEventRule();

    allowEventBridgeInvoke(analyticsEventRule, feedbackPolarityLambda);
    allowEventBridgeInvoke(analyticsEventRule, loginStatsLambda);

    const feedbackPolarityEventTarget = createAnalyticsEventTarget(analyticsEventRule, feedbackPolarityLambda);
    const loginStatsEventTarget = createAnalyticsEventTarget(analyticsEventRule, loginStatsLambda);
}