import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createLambdaFunction } from "../utils/lambda";
import { createRole } from "../utils/iam";
import { bikeInventoryTableName, usersTableName } from "../index";

export const createBikeLambdas = (existingRole: aws.iam.Role) => {

    // Get bikes Lambda
    const getBikesLambda = createLambdaFunction({
        functionName: "get-bikes",
        runtime: aws.lambda.Runtime.Python3d10,
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/bikes"),
        }),
        handler: "lambda_function.lambda_handler",
        roleArn: existingRole.arn,
        environmentVariables: {
            BIKE_INVENTORY_TABLE_NAME: bikeInventoryTableName,
            USERS_TABLE_NAME: usersTableName,
        },
        timeout: 30,
        memorySize: 256,
    }, false);

    // Create bike Lambda
    const createBikeLambda = createLambdaFunction({
        functionName: "create-bike",
        runtime: aws.lambda.Runtime.Python3d10,
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/bikes"),
        }),
        handler: "lambda_function.lambda_handler",
        roleArn: existingRole.arn,
        environmentVariables: {
            BIKE_INVENTORY_TABLE_NAME: bikeInventoryTableName,
        },
        timeout: 30,
        memorySize: 256,
    }, false);

    // Update bike Lambda
    const updateBikeLambda = createLambdaFunction({
        functionName: "update-bike",
        runtime: aws.lambda.Runtime.Python3d10,
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/bikes"),
        }),
        handler: "lambda_function.lambda_handler",
        roleArn: existingRole.arn,
        environmentVariables: {
            BIKE_INVENTORY_TABLE_NAME: bikeInventoryTableName,
        },
        timeout: 30,
        memorySize: 256,
    }, false);

    // Delete bike Lambda
    const deleteBikeLambda = createLambdaFunction({
        functionName: "delete-bike",
        runtime: aws.lambda.Runtime.Python3d10,
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/bikes"),
        }),
        handler: "lambda_function.lambda_handler",
        roleArn: existingRole.arn,
        environmentVariables: {
            BIKE_INVENTORY_TABLE_NAME: bikeInventoryTableName,
        },
        timeout: 30,
        memorySize: 256,
    }, false);

    return {
        getBikesLambda,
        createBikeLambda,
        updateBikeLambda,
        deleteBikeLambda,
    };
}; 