import * as aws from "@pulumi/aws";
import { createAuthLambdaRole } from "./iam/roles";
import { createCognitoResources, createIdentityPool } from "./cognito";
import { createAuthLambdas } from "./lambda";

import { addCorsSupport, createApiMethodsAndIntegrations, createApiResources, createLambdaPermissions, deployApi } from "./apigateway/api";
import { createSNSTopic } from "../utils/sns";
import { createMessagePassingInfrastructure } from "../messaging";
import { createMessageLambdaRole } from "../messaging/iam/roles";

export const provisionAuthModule = (
    dalScooterApiGateway: aws.apigateway.RestApi, 
    usersTable: aws.dynamodb.Table, 
    authSessions: aws.dynamodb.Table,
    bookingsTable: aws.dynamodb.Table,
    messageThreadsTable: aws.dynamodb.Table  // Pass the existing table instead of creating new one
) => {
    const authSNSTopic = createSNSTopic("DalScooter-auth-sns-topic");

    const cognitoResources = createCognitoResources();
    const identityPool = createIdentityPool(cognitoResources.userPool.id, cognitoResources.userPoolClient.id);

    // Creating a lambda role that will be used by authentication lambda functions.
    const authLambdaRole = createAuthLambdaRole(authSNSTopic);

    const lambdaOutputs = createAuthLambdas(authLambdaRole, cognitoResources.userPool, cognitoResources.userPoolClient, authSNSTopic, usersTable, authSessions);
    // Create booking Lambda using existing auth role

    // Create Message Passing Infrastructure using existing table
    const messageRole = createMessageLambdaRole();
    const messagePassingInfra = createMessagePassingInfrastructure(
        messageRole,
        messageThreadsTable,  // Use existing table instead of creating new one
        usersTable,
        bookingsTable
    );

    // Combine all lambdas including booking
    const allLambdas = {
        ...lambdaOutputs,
        messagePublisherLambda: messagePassingInfra.lambdas.messagePublisher,
        franchiseResponseLambda: messagePassingInfra.lambdas.franchiseResponse,
        messageHandlerLambda: messagePassingInfra.lambdas.messageHandler

    };

    const apiResources = createApiResources(dalScooterApiGateway);

    createLambdaPermissions(dalScooterApiGateway, allLambdas);

    const methodsAndIntegrations = createApiMethodsAndIntegrations(dalScooterApiGateway, apiResources, allLambdas, cognitoResources.userPool);

    const corsResponses = addCorsSupport(
        dalScooterApiGateway,
        apiResources,
        methodsAndIntegrations
    );

    return {
        authLambdaRole,
        authSNSTopic,
        cognitoResources,
        messagePassingInfra,
        lambdaOutputs,
        identityPool,
        apiEndpoints: {
            methods: methodsAndIntegrations.methods,
            integrations: methodsAndIntegrations.integrations,
            optionsMethods: methodsAndIntegrations.optionsMethods,
            optionsIntegrations: methodsAndIntegrations.optionsIntegrations,
            corsResponses,
            healthEndpoint: methodsAndIntegrations.healthEndpoint
        }
    };

}
