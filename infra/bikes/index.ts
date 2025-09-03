import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createBikeLambdas } from "./lambda";
import { createBikeApiEndpoints, createBikeLambdaPermissions } from "./api";
import { BikeTables } from "./types";
import { createRole } from "../utils";

export const createBikeInfrastructure = (
    apiGateway: aws.apigateway.RestApi,
    bikeInventoryTable: aws.dynamodb.Table,
    existingRole: aws.iam.Role
) => {
    // Create bike Lambda functions using existing role
    const bikeLambdas = createBikeLambdas(existingRole);

    // Create bike API endpoints
    const bikeApiEndpoints = createBikeApiEndpoints(apiGateway, bikeLambdas);

    // Create Lambda permissions for bike endpoints
    const bikeLambdaPermissions = createBikeLambdaPermissions(apiGateway, bikeLambdas);

    return {
        bikeLambdas,
        bikeApiEndpoints: {
            methods: bikeApiEndpoints.methods,
            integrations: bikeApiEndpoints.integrations,
            optionsMethods: bikeApiEndpoints.optionsMethods,
            optionsIntegrations: bikeApiEndpoints.optionsIntegrations,
            corsResponses: bikeApiEndpoints.corsResponses
        },
        bikeLambdaPermissions
    };
}; 