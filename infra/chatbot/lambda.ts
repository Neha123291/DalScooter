import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createLambdaFunction, createRole } from "../utils";

/**
 * Create Lex Lambda Function and IAM Role
 * 
 * This function creates the Lambda function that handles AWS Lex bot interactions
 * for the DALScooter virtual assistant. The bot helps users with:
 * - Navigation within the application
 * - Booking reference lookups
 * - Basic customer support
 * 
 * @param bookingsTable - DynamoDB table containing booking data
 * @returns The created Lambda function for Lex bot handling
 */
export const createLexLambdaIAM = (bookingsTable : aws.dynamodb.Table) => {
    // Create IAM role with necessary permissions for Lex Lambda function
    // Fixed: Use ManagedPolicy (singular) instead of ManagedPolicies (plural)
    const lexHandlerRole = createRole("lexHandlerRole", [], [
        aws.iam.ManagedPolicy.AmazonSESFullAccess,
        aws.iam.ManagedPolicy.AmazonDynamoDBFullAccess
    ]);

    // Create Lambda function for handling Lex bot requests
    // Uses Python runtime for natural language processing capabilities
    const lexHandler = createLambdaFunction(
        {
            functionName: "lexHandler",
            runtime: aws.lambda.Runtime.Python3d10,  // Python 3.10 runtime
            code: new pulumi.asset.AssetArchive({
                ".": new pulumi.asset.FileArchive("../lambda/lex-lambda")  // Package from local directory
            }),
            handler: "lex-lambda.lambda_handler",     // Entry point in Python file
            roleArn: lexHandlerRole.arn,              // Use the role created above
            environmentVariables: {
                BOOKINGS_TABLE: bookingsTable.name,   // DynamoDB table name for booking lookups
                DEFAULT_EMAIL_ADDRESS: "chand.newsletter+dalscooter.lex@gmail.com",  // Default email for notifications
            },
        },
        false  // Use regular Function (not CallbackFunction) since this is Python code
    );

    // Grant AWS Lex service permission to invoke this Lambda function
    // This allows the Lex bot to call the Lambda when users interact with it
    const lexInvokeLambdaPermission = new aws.lambda.Permission("allowLexInvoke", {
        action: "lambda:InvokeFunction",
        function: lexHandler,
        principal: "lex.amazonaws.com",  // AWS Lex service principal
    }, {
        dependsOn: [lexHandler],  // Ensure Lambda exists before creating permission
    });

    return lexHandler;
}


