import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createBikeApiEndpoints = (
    apiGateway: aws.apigateway.RestApi,
    bikeLambdas: Record<string, aws.lambda.Function>
) => {
    // Create bikes resource
    const bikesResource = new aws.apigateway.Resource("bikes-resource", {
        restApi: apiGateway.id,
        parentId: apiGateway.rootResourceId,
        pathPart: "bikes"
    });

    // Create bikes/{bikeId} resource for individual bikes
    const bikeIdResource = new aws.apigateway.Resource("bike-id-resource", {
        restApi: apiGateway.id,
        parentId: bikesResource.id,
        pathPart: "{bikeId}"
    });

    // Create API methods and integrations
    const methodsAndIntegrations = createBikeMethodsAndIntegrations(apiGateway, bikesResource, bikeIdResource, bikeLambdas);

    // Add CORS support
    const corsResponses = addBikeCorsSupport(apiGateway, bikesResource, bikeIdResource, methodsAndIntegrations);

    return {
        bikesResource,
        bikeIdResource,
        methods: methodsAndIntegrations.methods,
        integrations: methodsAndIntegrations.integrations,
        optionsMethods: methodsAndIntegrations.optionsMethods,
        optionsIntegrations: methodsAndIntegrations.optionsIntegrations,
        corsResponses: corsResponses // Return the actual CORS responses
    };
};

const createBikeMethodsAndIntegrations = (
    apiGateway: aws.apigateway.RestApi,
    bikesResource: aws.apigateway.Resource,
    bikeIdResource: aws.apigateway.Resource,
    bikeLambdas: Record<string, aws.lambda.Function>
) => {
    const methods: Record<string, aws.apigateway.Method> = {};
    const integrations: Record<string, aws.apigateway.Integration> = {};
    const optionsMethods: Record<string, aws.apigateway.Method> = {};
    const optionsIntegrations: Record<string, aws.apigateway.Integration> = {};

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
    };

    // Create bike endpoints
    createMethodIntegration("getBikes", bikesResource, bikeLambdas.getBikesLambda, "GET");
    createMethodIntegration("createBike", bikesResource, bikeLambdas.createBikeLambda, "POST");
    createMethodIntegration("updateBike", bikeIdResource, bikeLambdas.updateBikeLambda, "PUT");
    createMethodIntegration("deleteBike", bikeIdResource, bikeLambdas.deleteBikeLambda, "DELETE");

    // Create single OPTIONS method for bikes resource
    optionsMethods["bikesOptions"] = new aws.apigateway.Method("bikes-options-method", {
        restApi: apiGateway.id,
        resourceId: bikesResource.id,
        httpMethod: "OPTIONS",
        authorization: "NONE"
    });

    optionsIntegrations["bikesOptions"] = new aws.apigateway.Integration("bikes-options-integration", {
        restApi: apiGateway.id,
        resourceId: bikesResource.id,
        httpMethod: "OPTIONS",
        integrationHttpMethod: "POST",
        type: "AWS_PROXY",
        uri: bikeLambdas.getBikesLambda.invokeArn
    }, { dependsOn: [optionsMethods["bikesOptions"]] });

    // Create single OPTIONS method for bike-id resource
    optionsMethods["bikeIdOptions"] = new aws.apigateway.Method("bike-id-options-method", {
        restApi: apiGateway.id,
        resourceId: bikeIdResource.id,
        httpMethod: "OPTIONS",
        authorization: "NONE"
    });

    optionsIntegrations["bikeIdOptions"] = new aws.apigateway.Integration("bike-id-options-integration", {
        restApi: apiGateway.id,
        resourceId: bikeIdResource.id,
        httpMethod: "OPTIONS",
        integrationHttpMethod: "POST",
        type: "AWS_PROXY",
        uri: bikeLambdas.getBikesLambda.invokeArn
    }, { dependsOn: [optionsMethods["bikeIdOptions"]] });

    return {
        methods,
        integrations,
        optionsMethods,
        optionsIntegrations
    };
};

const addBikeCorsSupport = (
    apiGateway: aws.apigateway.RestApi,
    bikesResource: aws.apigateway.Resource,
    bikeIdResource: aws.apigateway.Resource,
    methodsAndIntegrations: ReturnType<typeof createBikeMethodsAndIntegrations>
) => {
    // For now, return empty array to avoid CORS configuration issues
    // The OPTIONS methods will handle basic CORS without complex responses
    return [];
};

export const createBikeLambdaPermissions = (
    apiGateway: aws.apigateway.RestApi,
    bikeLambdas: Record<string, aws.lambda.Function>
) => {
    const permissions: Record<string, aws.lambda.Permission> = {};
    
    Object.entries(bikeLambdas).forEach(([name, lambdaFunc]) => {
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
}; 