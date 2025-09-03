import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ApiEndpointOutput, createApiEndpoint } from "../../utils/api-endpoint";

export const createGetFeedbackEndpoint = (
    apiGateway: aws.apigateway.RestApi,
    parentResourceId: pulumi.Output<string>, // "/feedback" will be the parent resource ID
    getFeedbackLambda: aws.lambda.Function
): ApiEndpointOutput => {
    return createApiEndpoint(
        apiGateway,
        parentResourceId,
        "getFeedback",
        "POST",
        getFeedbackLambda
    );
}

export const createPutFeedbackEndpoint = (
    apiGateway: aws.apigateway.RestApi,
    parentResourceId: pulumi.Output<string>, // "/feedback" will be the parent resource ID
    submitFeedbackLambda: aws.lambda.Function
): ApiEndpointOutput => {
    return createApiEndpoint(
        apiGateway,
        parentResourceId,
        "submitFeedback",
        "POST",
        submitFeedbackLambda
    );
}