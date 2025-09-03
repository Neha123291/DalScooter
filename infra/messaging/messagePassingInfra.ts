import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

/**
 * Message Passing Infrastructure for DALScooter Customer Support
 * 
 * This module creates the complete messaging infrastructure for customer support:
 * - SNS topic for publishing customer concerns
 * - SQS queue with dead letter queue for reliable message processing
 * - Lambda functions for message handling and processing
 * - SNS-to-SQS subscription for async message flow
 * 
 * Team: DALScooter Team 17
 * Course: CSCI 5410 - Serverless Computing
 */

/**
 * Create SNS Topic for Customer Concerns
 * 
 * This topic receives customer support requests and distributes them
 * to the SQS queue for processing by franchise operators.
 */
export function createMessagePassingTopic() {
    return new aws.sns.Topic("dalscooter-customer-concerns", {
        name: "dalscooter-customer-concerns",
        displayName: "DALScooter Customer Concerns"
    });
}

/**
 * Create SQS Queues for Message Processing
 * 
 * Creates both a main processing queue and a dead letter queue (DLQ).
 * The DLQ captures messages that fail processing after 3 attempts.
 * 
 * @returns Object containing both the main queue and dead letter queue
 */
export function createMessageProcessingQueue() {
    // Create Dead Letter Queue first (must exist before main queue)
    const dlq = new aws.sqs.Queue("dalscooter-message-processing-dlq", {
        name: "dalscooter-message-processing-dlq",
        messageRetentionSeconds: 1209600, // 14 days
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "message-passing",
            Type: "dead-letter-queue"
        }
    });

    // Create main processing queue with explicit attribute configuration
    const queue = new aws.sqs.Queue("dalscooter-message-processing", {
        name: "dalscooter-message-processing",
        messageRetentionSeconds: 1209600, // 14 days
        visibilityTimeoutSeconds: 300,     // 5 minutes
        receiveWaitTimeSeconds: 20,        // Long polling
        maxMessageSize: 262144,            // 256 KB
        delaySeconds: 0,                   // No delay
        // Fixed: Ensure redrive policy has all required attributes explicitly set
        redrivePolicy: pulumi.all([dlq.arn]).apply(([dlqArn]) => {
            const policy = {
                deadLetterTargetArn: dlqArn,
                maxReceiveCount: 3
            };
            return JSON.stringify(policy);
        }),
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "message-passing",
            Type: "processing-queue"
        }
    }, {
        // Ensure DLQ is created before main queue
        dependsOn: [dlq]
    });

    return { queue, dlq };
}

// Create SNS to SQS subscription
export function createSnsToSqsSubscription(
    topic: aws.sns.Topic,
    queue: aws.sqs.Queue
) {
    // Allow SNS to send messages to SQS
    const queuePolicy = new aws.sqs.QueuePolicy("message-queue-policy", {
        queueUrl: queue.id,
        policy: pulumi.all([queue.arn, topic.arn]).apply(([queueArn, topicArn]) =>
            JSON.stringify({
                Version: "2012-10-17",
                Statement: [
                    {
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
                    }
                ]
            })
        )
    });

    // Create subscription
    const subscription = new aws.sns.TopicSubscription("sns-to-sqs-subscription", {
        topic: topic.arn,
        protocol: "sqs",
        endpoint: queue.arn,
        rawMessageDelivery: true  // Fixed: Enable raw message delivery for better SQS processing
    });

    return { queuePolicy, subscription };
}

// Create Lambda function for processing customer concerns
export function createMessageProcessorLambda(
    messageRole: aws.iam.Role,
    messageLogsTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table,
    bookingsTable: aws.dynamodb.Table,
    queue: aws.sqs.Queue
) {
    const lambda = new aws.lambda.Function("dalscooter-message-processor", {
        name: "dalscooter-message-processor",
        runtime: aws.lambda.Runtime.Python3d12, // FIXED: Updated to supported runtime
        role: messageRole.arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/message-processor")
        }),
        environment: {
            variables: {
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                USERS_TABLE: usersTable.name,
                BOOKINGS_TABLE: bookingsTable.name,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "development"
            }
        },
        timeout: 60,
        memorySize: 256
    }, {
        // FIXED: Add explicit dependency on DynamoDB table
        dependsOn: [messageLogsTable, usersTable, bookingsTable]
    });

    // Create SQS event source mapping with enhanced configuration
    const eventSourceMapping = new aws.lambda.EventSourceMapping("message-processor-trigger-v3", {
        eventSourceArn: queue.arn,
        functionName: lambda.name,
        batchSize: 5,  // REDUCED: Process fewer messages per batch for reliability
        maximumBatchingWindowInSeconds: 10,  // INCREASED: Wait longer to batch messages
        enabled: true,
        // FIXED: Add retry configuration
        functionResponseTypes: ["ReportBatchItemFailures"],  // Enable partial batch failure handling
    }, {
        dependsOn: [lambda, messageLogsTable],  // FIXED: Ensure table is ready before event mapping
        // REMOVED: import line that was causing the error
    });

    return { lambda, eventSourceMapping };
}

// Create Lambda function for publishing customer concerns
export function createMessagePublisherLambda(
    messageRole: aws.iam.Role,
    messageLogsTable: aws.dynamodb.Table,
    bookingsTable: aws.dynamodb.Table,
    topic: aws.sns.Topic
) {
    return new aws.lambda.Function("dalscooter-message-publisher", {
        name: "dalscooter-message-publisher",
        runtime: aws.lambda.Runtime.Python3d12, // FIXED: Updated runtime
        role: messageRole.arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/message-publisher")
        }),
        environment: {
            variables: {
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                BOOKINGS_TABLE: bookingsTable.name,
                SNS_TOPIC_ARN: topic.arn,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "development"
            }
        },
        timeout: 30,
        memorySize: 256
    }, {
        // FIXED: Add explicit dependencies
        dependsOn: [messageLogsTable, bookingsTable, topic]
    });
}

// Create Lambda function for franchise response handler
export function createFranchiseResponseLambda(
    messageRole: aws.iam.Role,
    messageLogsTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-franchise-response", {
        name: "dalscooter-franchise-response",
        runtime: aws.lambda.Runtime.Python3d12, // FIXED: Updated runtime
        role: messageRole.arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/franchise-response")
        }),
        environment: {
            variables: {
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                USERS_TABLE: usersTable.name,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "development"
            }
        },
        timeout: 30,
        memorySize: 256
    }, {
        // FIXED: Add explicit dependencies
        dependsOn: [messageLogsTable, usersTable]
    });
}

// Create Lambda function for message handling and history retrieval
export function createMessageHandlerLambda(
    messageRole: aws.iam.Role,
    messageLogsTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table
) {
    return new aws.lambda.Function("dalscooter-message-handler", {
        name: "dalscooter-message-handler",
        runtime: aws.lambda.Runtime.Python3d12, // FIXED: Updated runtime
        role: messageRole.arn,
        handler: "lambda_function.lambda_handler",
        code: new pulumi.asset.AssetArchive({
            ".": new pulumi.asset.FileArchive("../lambda/message-handler")
        }),
        environment: {
            variables: {
                MESSAGE_LOGS_TABLE: messageLogsTable.name,
                USERS_TABLE: usersTable.name,
                LOG_LEVEL: "INFO",
                ENVIRONMENT: "development"
            }
        },
        timeout: 30,
        memorySize: 256
    }, {
        // FIXED: Add explicit dependencies
        dependsOn: [messageLogsTable, usersTable]
    });
}

// Create complete message passing infrastructure
export function createMessagePassingInfrastructure(
    messageRole: aws.iam.Role,
    messageLogsTable: aws.dynamodb.Table,
    usersTable: aws.dynamodb.Table,
    bookingsTable: aws.dynamodb.Table
) {
    // Create SNS topic
    const topic = createMessagePassingTopic();
    
    // Create SQS queue
    const { queue, dlq } = createMessageProcessingQueue();
    
    // Connect SNS to SQS
    const { queuePolicy, subscription } = createSnsToSqsSubscription(topic, queue);
    
    // Create Lambda functions with proper dependencies
    const messagePublisher = createMessagePublisherLambda(
        messageRole, 
        messageLogsTable, 
        bookingsTable, 
        topic
    );
    
    const { lambda: messageProcessor, eventSourceMapping } = createMessageProcessorLambda(
        messageRole, 
        messageLogsTable, 
        usersTable, 
        bookingsTable, 
        queue
    );
    
    const franchiseResponse = createFranchiseResponseLambda(
        messageRole, 
        messageLogsTable, 
        usersTable
    );

    const messageHandler = createMessageHandlerLambda(
        messageRole,
        messageLogsTable,
        usersTable
    );
    
    return {
        topic,
        queue,
        dlq,
        queuePolicy,
        subscription,
        lambdas: {
            messagePublisher,
            messageProcessor,
            franchiseResponse,
            messageHandler
        },
        eventSourceMapping
    };
}