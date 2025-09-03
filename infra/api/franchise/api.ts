import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ApiEndpointOutput, createApiEndpoint } from "../../utils/api-endpoint";

export function createListFranchiseEndpoint(
    apiGateway: aws.apigateway.RestApi,
    parentResourceId: pulumi.Output<string>,
    listFranchisesLambda: aws.lambda.Function
) {
    return createApiEndpoint(
        apiGateway,
        parentResourceId,
        "list",
        "GET",
        listFranchisesLambda
    );
}