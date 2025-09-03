import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createLambdaFunction, createRole } from "../utils";

import { BookingTables } from "./types";

export const createBookingLambdas = (
    tables: BookingTables,
    userNotificationSubscriptionArn: pulumi.Output<string>
) => {
    // Use existing IAM role or create new one if not provided
    const bookingHandlerRole = createRole(
        "bookingHandlerRole",
        [],
        [
            aws.iam.ManagedPolicy.AmazonDynamoDBFullAccess,
            aws.iam.ManagedPolicy.AmazonSNSFullAccess,
        ]
    );

    // Create booking Lambda function
    const bookingLambda = createLambdaFunction(
        {
            functionName: "dalscooter-booking-handler",
            runtime: aws.lambda.Runtime.Python3d10,
            code: new pulumi.asset.AssetArchive({
                ".": new pulumi.asset.FileArchive("../lambda/bookings"),
            }),
            handler: "lambda_function.lambda_handler",
            roleArn: bookingHandlerRole.arn,
            environmentVariables: {
                BOOKINGS_TABLE_NAME: tables.bookingsTable.name,
                BIKES_TABLE_NAME: tables.bikeInventoryTable.name,
                USER_NOTIFICATION_TOPIC_ARN: userNotificationSubscriptionArn,
            },
            timeout: 30,
            memorySize: 256,
        },
        false
    );

    return {
        bookingLambda,
    };
};
