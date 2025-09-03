import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

/**
 * Create Lambda Function with Flexible Configuration
 * 
 * This utility function creates AWS Lambda functions with support for both:
 * 1. CallbackFunction (inline TypeScript/JavaScript code)
 * 2. Regular Function (packaged code from S3 or archive)
 * 
 * It automatically handles IAM role creation and policy attachments.
 * 
 * @param config - Lambda function configuration object
 * @param isNode - Whether to use CallbackFunction (true) or regular Function (false)
 * @param dependsOn - Optional array of resources this Lambda depends on
 * @returns The created Lambda function
 */

export function createLambdaFunction(
    config: {
        functionName: string;
        callback?: any; // This is lambda handler function
        code?:pulumi.asset.Archive; // Required if not using callback
        handler?: string; // Default is "index.handler"
        runtime?: aws.lambda.Runtime;
        timeout?: number;
        memorySize?: number;
        environmentVariables?: { [key: string]: pulumi.Input<string> | string };
        policies?: string[];
        roleArn?: string | pulumi.Input<string>; // Required if not using callback
        layers?: pulumi.Input<string>[]; // Optional, for additional Lambda layers
    },
    isNode: boolean = true,
    dependsOn?: pulumi.Input<pulumi.Resource>[]
) {
    const {
        functionName,
        callback,
        runtime = aws.lambda.Runtime.NodeJS22dX,
        timeout = 30,
        memorySize = 128,
        environmentVariables = {},
        policies = [aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole],
        layers = [],
    } = config;

    if (!policies.includes(aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole)) {
        policies.push(aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole);
    }

    if (isNode) {
        const lambdaFunction = new aws.lambda.CallbackFunction(functionName, {
            callback: callback,
            runtime: runtime,
            timeout: timeout,
            memorySize: memorySize,
            environment: {
                variables: environmentVariables,
            },
            policies: policies,
            layers: layers
        });
        return lambdaFunction;
    }

    const lambdaFunction = new aws.lambda.Function(functionName, {
        code: config.code,
        role: config.roleArn || "lamdbaRoleArn",
        handler: config.handler || "index.handler",
        runtime: runtime,
        timeout: timeout,
        memorySize: memorySize,
        environment: {
            variables: environmentVariables,
        },
        layers: layers,
    }, {
        dependsOn: dependsOn,
    });
    return lambdaFunction;
}
