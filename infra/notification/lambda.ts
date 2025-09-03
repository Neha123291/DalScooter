import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createLambdaFunction, createRole } from "../utils";
import { NotificationModuleTables } from "./type";

export const createSendNotificationLambda = (queue: aws.sqs.Queue, config: { tables: NotificationModuleTables }) => {
    const sendNotificationLambdaRole = createRole(
        "sendNotificationLambdaRole",
        [],
        [
            aws.iam.ManagedPolicy.AmazonSQSFullAccess,
            aws.iam.ManagedPolicy.AmazonSESFullAccess,
            aws.iam.ManagedPolicy.AmazonDynamoDBFullAccess,
        ]
    );
    
    /**
     * Send Notification Lambda Function
     * 
     * This Lambda function handles email notifications for the DALScooter application.
     * It processes messages from the SQS queue and sends emails for:
     * - User registration confirmations
     * - Booking confirmations and updates
     * - Password reset notifications
     * - System alerts
     * 
     * The function uses AWS SES (Simple Email Service) for sending emails.
     */
    const sendNotificationLambda = createLambdaFunction({
        functionName: "dalscooter-send-notification",
        runtime: aws.lambda.Runtime.Python3d12,
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/send-notification"),
        }),
        handler: "lambda_function.lambda_handler",
        environmentVariables: {
            // Email configuration for notification system
            SENDER_EMAIL: process.env.SENDER_EMAIL || "chand.newsletter+dalscooter+sender@gmail.com",
            RECEIVER_EMAIL: process.env.RECEIVER_EMAIL || "chand.newsletter+dalscooter+receiver@gmail.com",
            BOOKING_TABLE_NAME: config.tables.bookingsTable.name,
            BIKE_INVENTORY_TABLE_NAME: config.tables.bikeInventoryTable.name,
        },
        roleArn: sendNotificationLambdaRole.arn,
    }, false);

    /**
     * Event Source Mapping for SQS to Lambda
     * 
     * This creates a connection between the notification SQS queue and the Lambda function.
     * When messages are added to the queue, this mapping automatically triggers the Lambda.
     * 
     * Configuration:
     * - Processes one message at a time (batchSize: 1)
     * - No batching delay for immediate processing
     * - Automatically enabled for real-time notifications
     */
    new aws.lambda.EventSourceMapping("notificationEventSourceMapping", {
        eventSourceArn: queue.arn,
        functionName: sendNotificationLambda.name,
        batchSize: 1,                      // Process one notification at a time
        maximumBatchingWindowInSeconds: 0, // No delay - immediate processing
        enabled: true,                     // Automatically start processing messages
    }, {
        dependsOn: [queue, sendNotificationLambda], // Ensure resources exist first
    });

    return sendNotificationLambda
}

