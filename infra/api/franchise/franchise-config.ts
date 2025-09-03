import * as aws from "@pulumi/aws";
import { createFranchiseLamndaRole } from "./roles";
import { createListFranchisesLambda } from "./lambda/list-franchises";
import { createListFranchiseEndpoint } from "./api";

export function configureFranchiseAPI(
    apiGateway: aws.apigateway.RestApi
) {
    // Create the lambda role for franchise service.
    const franchiseLambdaRole = createFranchiseLamndaRole();

    // Create the Lambda function for listing franchises.
    const listFranchisesLambda = createListFranchisesLambda(franchiseLambdaRole);

    // Create the parent resource for the franchise API.
    const franchiseResource = new aws.apigateway.Resource(
        "FranchiseResource",
        {
            restApi: apiGateway.id,
            parentId: apiGateway.rootResourceId,
            pathPart: "franchise",
        }
    );

    const listFranchiseEndpoint = createListFranchiseEndpoint(
        apiGateway,
        franchiseResource.id,
        listFranchisesLambda
    )
}