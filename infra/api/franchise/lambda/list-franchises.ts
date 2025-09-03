import { createLambdaFunction } from "../../../utils";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

export const createListFranchisesLambda = (role: aws.iam.Role) => {
    return createLambdaFunction({
        functionName: "listFranchisesLambda",
        roleArn: role.arn,
        handler: "list-franchises.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            "." : new pulumi.asset.FileArchive("../lambda/list-franchises")
        }),
        environmentVariables: {
            FRANCHISE_TABLE: "DalScooter-Franchises"
        },
        memorySize: 128,
        timeout: 30,
        runtime: "python3.11"
    }, false);
}