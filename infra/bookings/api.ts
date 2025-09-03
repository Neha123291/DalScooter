import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createBookingApiEndpoints = (
    apiGateway: aws.apigateway.RestApi,
    bookingLambdas: Record<string, aws.lambda.Function>
) => {
    // Create bookings resource
    const bookingsResource = new aws.apigateway.Resource("bookings-resource", {
        restApi: apiGateway.id,
        parentId: apiGateway.rootResourceId,
        pathPart: "bookings"
    });

    // Create bookings/{bookingId} resource for individual bookings
    const bookingIdResource = new aws.apigateway.Resource("booking-id-resource", {
        restApi: apiGateway.id,
        parentId: bookingsResource.id,
        pathPart: "{bookingId}"
    });

    // Create API methods and integrations
    const methodsAndIntegrations = createBookingMethodsAndIntegrations(apiGateway, bookingsResource, bookingIdResource, bookingLambdas);

    // Add CORS support
    const corsResponses = addBookingCorsSupport(apiGateway, bookingsResource, bookingIdResource, methodsAndIntegrations);

    return {
        bookingsResource,
        bookingIdResource,
        methods: methodsAndIntegrations.methods,
        integrations: methodsAndIntegrations.integrations,
        optionsMethods: methodsAndIntegrations.optionsMethods,
        optionsIntegrations: methodsAndIntegrations.optionsIntegrations,
        corsResponses
    };
};

const createBookingMethodsAndIntegrations = (
    apiGateway: aws.apigateway.RestApi,
    bookingsResource: aws.apigateway.Resource,
    bookingIdResource: aws.apigateway.Resource,
    bookingLambdas: Record<string, aws.lambda.Function>
) => {
    const methods: Record<string, aws.apigateway.Method> = {};
    const integrations: Record<string, aws.apigateway.Integration> = {};
    const optionsMethods: Record<string, aws.apigateway.Method> = {};
    const optionsIntegrations: Record<string, aws.apigateway.Integration> = {};

    const createMethodIntegration = (
        name: string,
        resource: aws.apigateway.Resource,
        lambda: aws.lambda.Function
    ) => {
        // Create all HTTP methods for bookings
        const httpMethods = ["GET", "POST", "PUT", "DELETE"];
        
        httpMethods.forEach(method => {
            methods[`${name}-${method.toLowerCase()}`] = new aws.apigateway.Method(`${name}-${method.toLowerCase()}-method`, {
                restApi: apiGateway.id,
                resourceId: resource.id,
                httpMethod: method,
                authorization: "NONE"
            });

            integrations[`${name}-${method.toLowerCase()}`] = new aws.apigateway.Integration(`${name}-${method.toLowerCase()}-integration`, {
                restApi: apiGateway.id,
                resourceId: resource.id,
                httpMethod: method,
                integrationHttpMethod: "POST",
                type: "AWS_PROXY",
                uri: lambda.invokeArn
            }, { dependsOn: [methods[`${name}-${method.toLowerCase()}`]] });
        });

        // OPTIONS method for CORS preflight - create unique OPTIONS for each resource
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

    // Create booking endpoints for /bookings
    if (bookingLambdas.bookingLambda) {
        createMethodIntegration("bookings", bookingsResource, bookingLambdas.bookingLambda);
    }

    // Create booking endpoints for /bookings/{bookingId}
    if (bookingLambdas.bookingLambda) {
        createMethodIntegration("booking-id", bookingIdResource, bookingLambdas.bookingLambda);
    }

    return { 
        methods, 
        integrations, 
        optionsMethods, 
        optionsIntegrations
    };
};

const addBookingCorsSupport = (
    apiGateway: aws.apigateway.RestApi,
    bookingsResource: aws.apigateway.Resource,
    bookingIdResource: aws.apigateway.Resource,
    methodsAndIntegrations: any
) => {
    const { optionsMethods, optionsIntegrations } = methodsAndIntegrations;
    const corsResponses: aws.apigateway.IntegrationResponse[] = [];

    const corsResources = [
        { name: "bookings", resource: bookingsResource },
        { name: "booking-id", resource: bookingIdResource }
    ];

    corsResources.forEach(({ name, resource }) => {
        // Method response for OPTIONS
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

        // Integration response for OPTIONS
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
};

export const createBookingLambdaPermissions = (
    apiGateway: aws.apigateway.RestApi,
    bookingLambdas: Record<string, aws.lambda.Function>
) => {
    const permissions: Record<string, aws.lambda.Permission> = {};
    
    Object.entries(bookingLambdas).forEach(([name, lambdaFunc]) => {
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