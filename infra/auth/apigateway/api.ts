// Fresh API Gateway configuration for DALScooter
import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export function createApiResources(apiGateway: aws.apigateway.RestApi) {
    // Create main resource groups with clean naming
    const authResource = new aws.apigateway.Resource("auth-resource", {
        restApi: apiGateway.id,
        parentId: apiGateway.rootResourceId,
        pathPart: "auth"
    });

    const healthResource = new aws.apigateway.Resource("health-resource", {
        restApi: apiGateway.id,
        parentId: apiGateway.rootResourceId,
        pathPart: "health"
    });

    const signupResource = new aws.apigateway.Resource("signup-resource", {
        restApi: apiGateway.id,
        parentId: authResource.id,
        pathPart: "signup"
    });

    const factor1Resource = new aws.apigateway.Resource("factor1-resource", {
        restApi: apiGateway.id,
        parentId: authResource.id,
        pathPart: "factor1"
    });

    const factor2Resource = new aws.apigateway.Resource("factor2-resource", {
        restApi: apiGateway.id,
        parentId: authResource.id,
        pathPart: "factor2"
    });

    const factor3Resource = new aws.apigateway.Resource("factor3-resource", {
        restApi: apiGateway.id,
        parentId: authResource.id,
        pathPart: "factor3"
    });

    const messagesResource = new aws.apigateway.Resource("messages-resource", {
        restApi: apiGateway.id,
        parentId: apiGateway.rootResourceId,
        pathPart: "messages"
    });

    const submitConcernResource = new aws.apigateway.Resource("submit-concern-resource", {
        restApi: apiGateway.id,
        parentId: messagesResource.id,
        pathPart: "submit-concern"
    });

    const respondConcernResource = new aws.apigateway.Resource("respond-concern-resource", {
        restApi: apiGateway.id,
        parentId: messagesResource.id,
        pathPart: "respond"
    });

    const messageHistoryResource = new aws.apigateway.Resource("message-history-resource", {
        restApi: apiGateway.id,
        parentId: messagesResource.id,
        pathPart: "history"
    });

    return {
        authResource,
        healthResource,
        signupResource,
        factor1Resource,
        factor2Resource,
        factor3Resource,
        messagesResource,
        submitConcernResource,
        respondConcernResource,
        messageHistoryResource
    };
}

export function createHealthEndpoint(
    apiGateway: aws.apigateway.RestApi,
    healthResource: aws.apigateway.Resource
) {
    const healthMethod = new aws.apigateway.Method("health-method", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "GET",
        authorization: "NONE"
    });

    const healthIntegration = new aws.apigateway.Integration("health-integration", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "GET",
        type: "MOCK",
        requestTemplates: {
            "application/json": '{"statusCode": 200}'
        },
        passthroughBehavior: "WHEN_NO_MATCH"
    }, { dependsOn: [healthMethod] });

    const healthMethodResponse = new aws.apigateway.MethodResponse("health-method-response", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "GET",
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Origin": true,
            "method.response.header.Content-Type": true,
        }
    }, { dependsOn: [healthMethod] });

    const healthIntegrationResponse = new aws.apigateway.IntegrationResponse("health-integration-response", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "GET",
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Origin": "'*'",
            "method.response.header.Content-Type": "'application/json'",
        },
        responseTemplates: {
            "application/json": JSON.stringify({
                status: "healthy",
                service: "dalscooter-api",
                timestamp: "$context.requestTime",
                version: "1.0"
            })
        }
    }, { dependsOn: [healthIntegration, healthMethodResponse] });

    const healthOptionsMethod = new aws.apigateway.Method("health-options-method", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "OPTIONS",
        authorization: "NONE"
    });

    const healthOptionsIntegration = new aws.apigateway.Integration("health-options-integration", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "OPTIONS",
        type: "MOCK",
        requestTemplates: {
            "application/json": '{"statusCode": 200}'
        },
        passthroughBehavior: "WHEN_NO_MATCH"
    }, { dependsOn: [healthOptionsMethod] });

    const healthOptionsMethodResponse = new aws.apigateway.MethodResponse("health-options-method-response", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "OPTIONS",
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Headers": true,
            "method.response.header.Access-Control-Allow-Methods": true,
            "method.response.header.Access-Control-Allow-Origin": true,
        }
    }, { dependsOn: [healthOptionsMethod] });

    const healthOptionsIntegrationResponse = new aws.apigateway.IntegrationResponse("health-options-integration-response", {
        restApi: apiGateway.id,
        resourceId: healthResource.id,
        httpMethod: "OPTIONS",
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Headers": "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token,Accept,Accept-Language,Content-Language,X-Requested-With'",
            "method.response.header.Access-Control-Allow-Methods": "'GET,POST,OPTIONS,PUT,DELETE'",
            "method.response.header.Access-Control-Allow-Origin": "'*'",
        }
    }, { dependsOn: [healthOptionsIntegration, healthOptionsMethodResponse] });

    return {
        healthMethod,
        healthIntegration,
        healthMethodResponse,
        healthIntegrationResponse,
        healthOptionsMethod,
        healthOptionsIntegration,
        healthOptionsMethodResponse,
        healthOptionsIntegrationResponse
    };
}

export function createApiMethodsAndIntegrations(
    apiGateway: aws.apigateway.RestApi,
    resources: ReturnType<typeof createApiResources>,
    lambdas: Record<string, aws.lambda.Function>,
    cognitoUserPool?: aws.cognito.UserPool
) {
    const methods: Record<string, aws.apigateway.Method> = {};
    const integrations: Record<string, aws.apigateway.Integration> = {};
    const optionsMethods: Record<string, aws.apigateway.Method> = {};
    const optionsIntegrations: Record<string, aws.apigateway.Integration> = {};

    // Create Cognito Authorizer for authentication endpoints
    let cognitoAuthorizer: aws.apigateway.Authorizer | undefined;
    if (cognitoUserPool) {
        cognitoAuthorizer = new aws.apigateway.Authorizer("cognito-authorizer", {
            restApi: apiGateway.id,
            type: "COGNITO_USER_POOLS",
            providerArns: [cognitoUserPool.arn],
            identitySource: "method.request.header.Authorization",
            authorizerResultTtlInSeconds: 300
        });
    }

    const createMethodIntegration = (
        name: string,
        resource: aws.apigateway.Resource,
        lambda: aws.lambda.Function,
        httpMethod: string = "POST"
    ) => {
        methods[name] = new aws.apigateway.Method(`${name}-method`, {
            restApi: apiGateway.id,
            resourceId: resource.id,
            httpMethod: httpMethod,
            authorization: "NONE"
        });

        integrations[name] = new aws.apigateway.Integration(`${name}-integration`, {
            restApi: apiGateway.id,
            resourceId: resource.id,
            httpMethod: httpMethod,
            integrationHttpMethod: "POST",
            type: "AWS_PROXY",
            uri: lambda.invokeArn
        }, { dependsOn: [methods[name]] });

        optionsMethods[name] = new aws.apigateway.Method(`${name}-options-method`, {
            restApi: apiGateway.id,
            resourceId: resource.id,
            httpMethod: "OPTIONS",
            authorization: "NONE"
        });

        optionsIntegrations[name] = new aws.apigateway.Integration(`${name}-options-integration`, {
            restApi: apiGateway.id,
            resourceId: resource.id,
            httpMethod: "OPTIONS",
            type: "MOCK",
            requestTemplates: {
                "application/json": '{"statusCode": 200}'
            },
            passthroughBehavior: "WHEN_NO_MATCH"
        }, { dependsOn: [optionsMethods[name]] });
    };

    // Create authentication endpoints
    createMethodIntegration("signup", resources.signupResource, lambdas.signupLambda);
    createMethodIntegration("factor1", resources.factor1Resource, lambdas.factor1Lambda);
    createMethodIntegration("factor2", resources.factor2Resource, lambdas.factor2Lambda);
    createMethodIntegration("factor3", resources.factor3Resource, lambdas.factor3Lambda);

    // Create message passing endpoints
    if (lambdas.messagePublisherLambda) {
        createMethodIntegration("submitConcern", resources.submitConcernResource, lambdas.messagePublisherLambda);
    }
    
    if (lambdas.franchiseResponseLambda) {
        createMethodIntegration("respondConcern", resources.respondConcernResource, lambdas.franchiseResponseLambda);
    }

    if (lambdas.messageHandlerLambda) {
        createMethodIntegration("messageHistory", resources.messageHistoryResource, lambdas.messageHandlerLambda, "GET");
    }

    const healthEndpoint = createHealthEndpoint(apiGateway, resources.healthResource);

    return { 
        methods, 
        integrations, 
        optionsMethods, 
        optionsIntegrations,
        healthEndpoint
    };
}

export function addCorsSupport(
    apiGateway: aws.apigateway.RestApi,
    resources: ReturnType<typeof createApiResources>,
    methodsAndIntegrations: ReturnType<typeof createApiMethodsAndIntegrations>
) {
    const { optionsMethods, optionsIntegrations } = methodsAndIntegrations;
    const corsResponses: aws.apigateway.IntegrationResponse[] = [];

    const corsResources = [
        { name: "signup", resource: resources.signupResource },
        { name: "factor1", resource: resources.factor1Resource },
        { name: "factor2", resource: resources.factor2Resource },
        { name: "factor3", resource: resources.factor3Resource },
        { name: "submitConcern", resource: resources.submitConcernResource },
        { name: "respondConcern", resource: resources.respondConcernResource },
        { name: "messageHistory", resource: resources.messageHistoryResource }
    ];

    corsResources.forEach(({ name, resource }) => {
        if (!optionsMethods[name] || !optionsIntegrations[name]) {
            return;
        }

        const optionsMethodResponse = new aws.apigateway.MethodResponse(`${name}-options-method-response`, {
            restApi: apiGateway.id,
            resourceId: resource.id,
            httpMethod: "OPTIONS",
            statusCode: "200",
            responseParameters: {
                "method.response.header.Access-Control-Allow-Headers": true,
                "method.response.header.Access-Control-Allow-Methods": true,
                "method.response.header.Access-Control-Allow-Origin": true,
                "method.response.header.Access-Control-Max-Age": true,
            }
        }, { 
            dependsOn: [optionsMethods[name]]
        });

        const optionsIntegrationResponse = new aws.apigateway.IntegrationResponse(`${name}-options-integration-response`, {
            restApi: apiGateway.id,
            resourceId: resource.id,
            httpMethod: "OPTIONS",
            statusCode: "200",
            responseParameters: {
                "method.response.header.Access-Control-Allow-Headers": "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token,Accept,Accept-Language,Content-Language,X-Requested-With'",
                "method.response.header.Access-Control-Allow-Methods": "'GET,POST,OPTIONS,PUT,DELETE,HEAD,PATCH'",
                "method.response.header.Access-Control-Allow-Origin": "'*'",
                "method.response.header.Access-Control-Max-Age": "'86400'",
            }
        }, { 
            dependsOn: [optionsIntegrations[name], optionsMethodResponse]
        });

        corsResponses.push(optionsIntegrationResponse);
    });

    return corsResponses;
}

export function deployApi(
    apiGateway: aws.apigateway.RestApi,
    methodsAndIntegrations: ReturnType<typeof createApiMethodsAndIntegrations>,
    corsResponses: aws.apigateway.IntegrationResponse[],
    additionalDependencies: any[] = []
) {
    const { methods, integrations, optionsMethods, optionsIntegrations, healthEndpoint } = methodsAndIntegrations;
    
    const allDependencies = [
        ...Object.values(methods),
        ...Object.values(integrations),
        ...Object.values(optionsMethods),
        ...Object.values(optionsIntegrations),
        ...Object.values(healthEndpoint),
        ...corsResponses,
        ...additionalDependencies
    ];

    const deployment = new aws.apigateway.Deployment("api-deployment", {
        restApi: apiGateway.id,
        description: `DalScooter API Deployment - ${new Date().toISOString()}`
    }, {
        dependsOn: allDependencies
    });

    // Use existing stage if it exists, otherwise create new one
    const apiStage = new aws.apigateway.Stage("api-stage", {
        restApi: apiGateway.id,
        deployment: deployment.id,
        stageName: "dev",
        xrayTracingEnabled: false,
        cacheClusterEnabled: false
    });

    return { deployment, apiStage };
}

export function createLambdaPermissions(
    apiGateway: aws.apigateway.RestApi,
    lambdas: Record<string, aws.lambda.Function>
) {
    const permissions: Record<string, aws.lambda.Permission> = {};
    
    Object.entries(lambdas).forEach(([name, lambdaFunc]) => {
        if (lambdaFunc) {
            permissions[`${name}Permission`] = new aws.lambda.Permission(`${name}-api-permission`, {
                statementId: `AllowExecutionFromAPIGateway-${name}`,
                action: "lambda:InvokeFunction",
                function: lambdaFunc.name,
                principal: "apigateway.amazonaws.com",
                sourceArn: pulumi.interpolate`${apiGateway.executionArn}/*/*`
            });
        }
    });
    
    return permissions;
}
