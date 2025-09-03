import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

// Create SNS Topic for booking requests
export function createBookingRequestsTopic() {
    return new aws.sns.Topic("dalscooter-booking-requests", {
        name: "dalscooter-booking-requests",
        displayName: "DALScooter Booking Requests",
        tags: {
            Project: "dalscooter",
            Environment: "dev",
            Module: "booking-approval"
        }
    });
}

// Create SQS Queue for booking requests with DLQ
export function createBookingRequestsQueue() {
    // Dead Letter Queue
    const dlq = new aws.sqs.Queue("dalscooter-booking-requests-dlq", {
        name: "dalscooter-booking-requests-dlq",
        messageRetentionSeconds: 1209600, // 14 days
        tags: {
            Project: "dalscooter",
            Environment: "dev",
            Module: "booking-approval",
            Type: "dlq"
        }
    });

    // Main Queue
    const queue = new aws.sqs.Queue("dalscooter-booking-requests", {
        name: "dalscooter-booking-requests",
        visibilityTimeoutSeconds: 300, // 5 minutes
        messageRetentionSeconds: 1209600, // 14 days
        redrivePolicy: pulumi.all([dlq.arn]).apply(([dlqArn]) => {
            return JSON.stringify({
                deadLetterTargetArn: dlqArn,
                maxReceiveCount: 3
            });
        }),
        tags: {
            Project: "dalscooter",
            Environment: "dev",
            Module: "booking-approval",
            Type: "main-queue"
        }
    });

    return { queue, dlq };
}

// Create SNS to SQS subscription
export function createBookingRequestsSubscription(topic: aws.sns.Topic, queue: aws.sqs.Queue) {
    // Queue policy to allow SNS to send messages
    const queuePolicy = new aws.sqs.QueuePolicy("dalscooter-booking-requests-policy", {
        queueUrl: queue.url,
        policy: pulumi.all([topic.arn, queue.arn]).apply(([topicArn, queueArn]) => {
            return JSON.stringify({
                Version: "2012-10-17",
                Statement: [{
                    Effect: "Allow",
                    Principal: {
                        Service: "sns.amazonaws.com"
                    },
                    Action: "sqs:SendMessage",
                    Resource: queueArn,
                    Condition: {
                        ArnEquals: {
                            "aws:SourceArn": topicArn
                        }
                    }
                }]
            });
        })
    });

    // SNS subscription
    const subscription = new aws.sns.TopicSubscription("dalscooter-booking-requests-subscription", {
        topic: topic.arn,
        protocol: "sqs",
        endpoint: queue.arn
    });

    return { queuePolicy, subscription };
}

// Create Lambda function for booking approval processing
export function createBookingApprovalLambda(
    approvalRole: aws.iam.Role,
    bookingsTable: aws.dynamodb.Table,
    bikesTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table,
    queue: aws.sqs.Queue
) {
    const lambda = new aws.lambda.Function("dalscooter-booking-approval-processor", {
        name: "dalscooter-booking-approval-processor",
        runtime: aws.lambda.Runtime.Python3d10,
        handler: "lambda_function.lambda_handler",
        role: approvalRole.arn,
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/booking-approval-processor")
        }),
        timeout: 300, // 5 minutes
        memorySize: 512,
        environment: {
            variables: {
                BOOKINGS_TABLE_NAME: bookingsTable.name,
                BIKES_TABLE_NAME: bikesTable.name,
                USERS_TABLE_NAME: usersTable.name,
                SNS_TOPIC_ARN: "arn:aws:sns:us-east-1:290780714848:dalscooter-notifications"
            }
        },
        tags: {
            Project: "dalscooter",
            Environment: "dev",
            Module: "booking-approval"
        }
    });

    // Event source mapping to trigger Lambda from SQS
    const eventSourceMapping = new aws.lambda.EventSourceMapping("dalscooter-booking-approval-esm", {
        eventSourceArn: queue.arn,
        functionName: lambda.name,
        batchSize: 1, // Process one message at a time for better control
        maximumBatchingWindowInSeconds: 5
    });

    return { lambda, eventSourceMapping };
}

// Main function to create all booking approval infrastructure
export function createBookingApprovalInfrastructure(
    approvalRole: aws.iam.Role,
    bookingsTable: aws.dynamodb.Table,
    bikesTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table
) {
    const topic = createBookingRequestsTopic();
    const { queue, dlq } = createBookingRequestsQueue();
    const { queuePolicy, subscription } = createBookingRequestsSubscription(topic, queue);
    const { lambda, eventSourceMapping } = createBookingApprovalLambda(
        approvalRole,
        bookingsTable,
        bikesTable,
        usersTable,
        queue
    );

    return {
        topic,
        queue,
        dlq,
        queuePolicy,
        subscription,
        lambda,
        eventSourceMapping
    };
} 