import * as aws from "@pulumi/aws";
import { addRolePermissions, createRole } from "../../utils/iam"

/**
 * Create IAM Role for Authentication Lambda Functions
 * 
 * This role is used by all authentication-related Lambda functions including:
 * - User signup and registration
 * - Factor 1 authentication (email/password via Cognito)
 * - Factor 2 authentication (security question validation)
 * - Factor 3 authentication (Caesar cipher challenge)
 * 
 * @param authSNSTopic - SNS topic for authentication notifications
 * @returns IAM role with necessary permissions for auth operations
 */
export const createAuthLambdaRole = (authSNSTopic: aws.sns.Topic) => {
    // Create role with Cognito permissions for user management
    // Fixed: Use ManagedPolicy (singular) instead of ManagedPolicies (plural)
    const authLambdaRole = createRole("authLambdaRole", [], [
        aws.iam.ManagedPolicy.AmazonCognitoPowerUser,  // Full Cognito access for user operations
    ]);

    // Add custom inline permissions for specific DALScooter operations
    // These permissions allow auth Lambda functions to:
    // 1. Access DynamoDB tables for user data and auth sessions
    // 2. Publish to SNS for notifications
    // 3. Manage Cognito users for authentication
    addRolePermissions("auth-role-permissions", authLambdaRole, [
        {
            // DynamoDB permissions for all DALScooter tables
            Effect: "Allow",
            Action: [
                "dynamodb:GetItem",        // Read individual records
                "dynamodb:PutItem",        // Create new records
                "dynamodb:UpdateItem",     // Modify existing records
                "dynamodb:DeleteItem",     // Remove records
                "dynamodb:Query",          // Query with indexes
                "dynamodb:Scan",           // Full table scans
                "dynamodb:BatchGetItem",   // Batch read operations
                "dynamodb:BatchWriteItem", // Batch write operations
                "dynamodb:DescribeTable",  // Get table metadata
                "dynamodb:CreateTable",    // Table management
                "dynamodb:ListTables"      // List all tables
            ],
            Resource: [
                "arn:aws:dynamodb:us-east-1:290780714848:table/*"  // All DynamoDB tables
            ]
        },
        {
            // SNS permissions for authentication notifications
            Effect: "Allow",
            Action: [
                "sns:Publish"  // Send notifications for registration/login events
            ],
            Resource: [
                authSNSTopic.arn  // Specific SNS topic for auth events
            ]
        },
        {
            // Cognito permissions for comprehensive user management
            // TODO: Restrict to specific user pool ARN for better security
            Effect: "Allow",
            Action: [
                "cognito-idp:AdminGetUser",       // Retrieve user information
                "cognito-idp:AdminCreateUser",    // Create new user accounts
                "cognito-idp:AdminSetUserPassword", // Set/reset passwords
                "cognito-idp:AdminInitiateAuth",  // Start authentication flow
                "cognito-idp:AdminConfirmSignUp", // Confirm user registration
                "cognito-idp:AdminDeleteUser",    // Delete user accounts
                "cognito-idp:ListUsers"           // List users in pool
            ],
            Resource: "*",  // All Cognito resources (should be restricted to specific pool)
        }
    ]);
    
    return authLambdaRole;
}