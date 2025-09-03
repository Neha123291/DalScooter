import * as aws from "@pulumi/aws";
import { addRolePermissions, createRole } from "../../utils/iam"

/**
 * Create IAM Role for Message Passing Lambda Functions
 * 
 * This role is used by Lambda functions that handle customer support messaging:
 * - Message publisher (submit customer concerns)
 * - Message handler (process message queue)
 * - Franchise response (respond to customer concerns)
 * 
 * @returns IAM role with permissions for messaging operations
 */
export const createMessageLambdaRole = () => {
    // Create role with basic Lambda execution permissions
    // Fixed: Use ManagedPolicy (singular) instead of ManagedPolicies (plural)
    const messageLambdaRole = createRole("messageLambdaRole", [], [
        aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole,  // CloudWatch Logs access
    ]);

    // Add custom inline permissions for DALScooter message passing operations
    // These permissions enable Lambda functions to:
    // 1. Access DynamoDB tables for message storage and user data
    // 2. Publish/subscribe to SNS topics for notifications
    // 3. Send/receive SQS messages for async processing
    addRolePermissions("message-role-permissions", messageLambdaRole, [
        {
            // DynamoDB permissions for message and user data access
            Effect: "Allow",
            Action: [
                "dynamodb:GetItem",        // Read individual records
                "dynamodb:PutItem",        // Create new message records
                "dynamodb:UpdateItem",     // Update message status
                "dynamodb:DeleteItem",     // Remove old messages
                "dynamodb:Query",          // Query messages by user/thread
                "dynamodb:Scan",           // Scan for analytics
                "dynamodb:BatchGetItem",   // Batch operations
                "dynamodb:BatchWriteItem", // Batch message creation
                "dynamodb:DescribeTable"   // Table metadata access
            ],
            Resource: [
                "arn:aws:dynamodb:us-east-1:290780714848:table/DalScooter-*",        // All DalScooter tables
                "arn:aws:dynamodb:us-east-1:290780714848:table/DalScooter-*/index/*" // All table indexes
            ]
        },
        {
            // SNS permissions for message notifications and topic management
            Effect: "Allow",
            Action: [
                "sns:Publish",            // Send notifications
                "sns:Subscribe",          // Subscribe to topics
                "sns:Unsubscribe",        // Unsubscribe from topics
                "sns:ListTopics",         // List available topics
                "sns:GetTopicAttributes"  // Get topic details
            ],
            Resource: [
                "arn:aws:sns:us-east-1:290780714848:dalscooter-*",  // Legacy naming pattern
                "arn:aws:sns:us-east-1:290780714848:DalScooter-*"   // Current naming pattern
            ]
        },
        {
            // SQS permissions for asynchronous message processing
            Effect: "Allow",
            Action: [
                "sqs:ReceiveMessage",      // Receive messages from queue
                "sqs:DeleteMessage",       // Remove processed messages
                "sqs:GetQueueAttributes",  // Get queue metadata
                "sqs:SendMessage"          // Send messages to queue
            ],
            Resource: "*"  // All SQS queues (could be restricted to specific patterns)
        }
    ]);
    
    return messageLambdaRole;
}
