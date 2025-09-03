import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

export interface OptionsData {
    method: aws.apigateway.Method;
    methodResponse: aws.apigateway.MethodResponse;
    integration: aws.apigateway.Integration;
    integrationResponse: aws.apigateway.IntegrationResponse;
}

export interface ApiEndpointOutput {
    resource?: aws.apigateway.Resource;
    method: aws.apigateway.Method;
    integration: aws.apigateway.Integration;
    lambdaPermission?: aws.lambda.Permission;
    optionsData: OptionsData
}

export const createApiEndpoint = (
    apiGateway: aws.apigateway.RestApi,
    parentResourceId: pulumi.Input<string>,
    pathPart: string,
    httpMethod: "GET" | "POST" | "PUT" | "DELETE",
    feedbackLambda: aws.lambda.Function
) : ApiEndpointOutput => {
    const res = new aws.apigateway.Resource(`resource-${pathPart}`, {
        restApi: apiGateway.id,
        parentId: parentResourceId,
        pathPart: pathPart
    });

    const method = new aws.apigateway.Method(`method-${httpMethod}-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: res.id,
        httpMethod: httpMethod,
        authorization: "NONE"
    });

    const methodResponse = new aws.apigateway.MethodResponse(`method-response-${httpMethod}-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: res.id,
        httpMethod: httpMethod,
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Origin": true,
            "method.response.header.Access-Control-Allow-Headers": true,
            "method.response.header.Access-Control-Allow-Methods": true
        }
    });

    const integration = new aws.apigateway.Integration(`integration-${httpMethod}-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: res.id,
        httpMethod: method.httpMethod,
        type: "AWS_PROXY",
        integrationHttpMethod: "POST",
        uri: feedbackLambda.invokeArn 
    });

    const integrationResponse = new aws.apigateway.IntegrationResponse(`integration-response-${httpMethod}-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: res.id,
        httpMethod: httpMethod,
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Origin": "'*'",
            "method.response.header.Access-Control-Allow-Headers": "'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'",
            "method.response.header.Access-Control-Allow-Methods": "'GET,POST,OPTIONS'",
        },
        responseTemplates: {
            "application/json": ""
        }
    }, {
        dependsOn: [methodResponse]
    });

    const lambdaPermission = new aws.lambda.Permission(`apigw-lambda-permission-${httpMethod}-${pathPart}`, {
        action: "lambda:InvokeFunction",
        function: feedbackLambda.name,
        principal:  "apigateway.amazonaws.com",
        sourceArn: pulumi.interpolate`${apiGateway.executionArn}/*/${httpMethod}${res.path}`
    });

    const optionsData = createOptionsMethod(apiGateway, res, pathPart);

    return {
        resource: res,
        method: method,
        integration: integration,
        lambdaPermission: lambdaPermission,
        optionsData: optionsData
    };

}

function createOptionsMethod(
    apiGateway: aws.apigateway.RestApi, 
    resource: aws.apigateway.Resource,
    pathPart: string
): OptionsData {
    const optionsMethod = new aws.apigateway.Method(`options-method-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: resource.id,
        httpMethod: "OPTIONS",
        authorization: "NONE"
    });

    const optionsMethodResponse = new aws.apigateway.MethodResponse(`options-method-response-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: resource.id,
        httpMethod: optionsMethod.httpMethod,
        statusCode: "200",
        responseParameters: {
            "method.response.header.Access-Control-Allow-Headers": true,
            "method.response.header.Access-Control-Allow-Methods": true,
            "method.response.header.Access-Control-Allow-Origin": true
        }
    });

    const optionsIntegration = new aws.apigateway.Integration(`options-integration-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: resource.id,
        httpMethod: optionsMethod.httpMethod,
        type: "MOCK",
        requestTemplates: {
            "application/json": `{"statusCode": 200}`
        },
    });

    const optionsIntegrationResponse = new aws.apigateway.IntegrationResponse(`options-integration-response-${pathPart}`, {
        restApi: apiGateway.id,
        resourceId: resource.id,
        httpMethod: optionsMethod.httpMethod,
        statusCode: "200",
        responseTemplates: {
            'application/json': ""
        },
        responseParameters: {
            "method.response.header.Access-Control-Allow-Headers": "'*'",
            "method.response.header.Access-Control-Allow-Methods": "'GET,POST,OPTIONS'",
            "method.response.header.Access-Control-Allow-Origin": "'*'",
        }
    }, {
        dependsOn: [optionsMethodResponse, optionsIntegration]
    });

    return {
        method: optionsMethod,
        methodResponse: optionsMethodResponse,
        integration: optionsIntegration,
        integrationResponse: optionsIntegrationResponse
    };
}