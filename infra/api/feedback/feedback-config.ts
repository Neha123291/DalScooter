import * as aws from "@pulumi/aws";
import { createFeedbackLambdaRole } from "./roles";
import { createGetFeedbackLambda } from "./lambda/get-feedback";
import { createSubmitFeedbackLambda } from "./lambda/submit-feedback";
import { createGetFeedbackEndpoint, createPutFeedbackEndpoint } from "./api";

export function configureFeedbackAPI(
    apiGateway: aws.apigateway.RestApi,

) {
    // Create lambda role for feedback service.
    const feedbackLambdaRole = createFeedbackLambdaRole();
    
    // Create the lambda functions;
    const getFeedbackLambda = createGetFeedbackLambda(feedbackLambdaRole);
    const submitFeedbackLambda = createSubmitFeedbackLambda(feedbackLambdaRole);

    // Create the feedback endpoints.
        const feedbackResource = new aws.apigateway.Resource(
        "FeedbackResource",
        {
            restApi: apiGateway.id,
            parentId: apiGateway.rootResourceId,
            pathPart: "feedback",
        }
    );

    const getFeedbackEndpoint = createGetFeedbackEndpoint(
        apiGateway,
        feedbackResource.id,
        getFeedbackLambda
    );

    const submitFeedbackEndpoint = createPutFeedbackEndpoint(
        apiGateway,
        feedbackResource.id,
        submitFeedbackLambda
    );

}