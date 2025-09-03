import * as aws from "@pulumi/aws";

const REGION = "us-east-1";
const provider = new aws.Provider("aws-provider", {
    region: REGION,
});

import { createDalScooterTables } from "./database";
import { provisionNotificationModule } from "./notification/";
import { provisionLexBot } from "./chatbot/";
import { configureAPIEndpoints, createApiGateway } from "./api/api";
import { provisionAuthModule } from "./auth/auth";
import { configureAnalyticsModule } from "./analytics/analytics";
import { deployCompleteApi } from "./api/deployment";
import { provisionBookingModule } from "./bookings/";
import { createBikeInfrastructure } from "./bikes/";
import { provisionAmplifyHosting } from "./amplify/";

// Create the main API Gateway that will handle all HTTP requests
const dalScooterApiGateway = createApiGateway();

// Create all DynamoDB tables needed for the application
// Tables: users, auth sessions, bookings, message threads, bikes
const dalScooterTables = createDalScooterTables();

const authModuleResult = provisionAuthModule(
    dalScooterApiGateway,
    dalScooterTables.usersTable,        // User account storage
    dalScooterTables.authSessions,      // Authentication session management
    dalScooterTables.bookingsTable,     // Booking data for reference
    dalScooterTables.messageThreadsTable // Customer support message storage
);

const notificationModuleResult = provisionNotificationModule({
    tables: {
        bookingsTable: dalScooterTables.bookingsTable,
        bikeInventoryTable: dalScooterTables.bikeInventoryTable,
    }
});

// Create booking module first to get endpoints
const bookingModuleResult = provisionBookingModule(
    dalScooterApiGateway,
    {
        bookingsTable: dalScooterTables.bookingsTable,
        bikeInventoryTable: dalScooterTables.bikeInventoryTable,
        usersTable: dalScooterTables.usersTable
    },
    notificationModuleResult.snsDetails.userNotificationSubscription.topic, // Pass existing SNS topic for notifications
);

// Create bike management infrastructure
const bikeModuleResult = createBikeInfrastructure(
    dalScooterApiGateway,
    dalScooterTables.bikeInventoryTable,
    authModuleResult.authLambdaRole
);

// Create the virtual assistant (Lex bot) for customer support and navigation
const dalScooterLexBot = provisionLexBot(dalScooterTables.bookingsTable);

configureAnalyticsModule();

configureAPIEndpoints(dalScooterApiGateway);

// Deploy the complete API with all endpoints from all modules
const completeApiDeployment = deployCompleteApi(dalScooterApiGateway, [
    authModuleResult.apiEndpoints,
    bookingModuleResult.bookingApiEndpoints,
    bikeModuleResult.bikeApiEndpoints
]);

// Frontend Deployment Outputs
const amplifyDeployment = provisionAmplifyHosting({
            VITE_API_URL: completeApiDeployment.apiStage.invokeUrl,
            VITE_USER_POOL_ID: authModuleResult.cognitoResources.userPool.id,
            VITE_CLIENT_ID: authModuleResult.cognitoResources.userPoolClient.id,
            VITE_LEX_BOT_ID: dalScooterLexBot.lexBotId,
            VITE_LEX_BOT_ALIAS_ID: "",
            VITE_LEX_LOCALE_ID: "en-US",
            VITE_AWS_IDENTITY_POOL_ID: authModuleResult.identityPool.id,
            VITE_REGION: "us-east-1",
            VITE_AWS_REGION: "us-east-1"
});

// ============================================================================
// PULUMI STACK OUTPUTS
// These exports make values available after deployment for frontend configuration
// ============================================================================

// Core API Configuration
export const apiUrl = completeApiDeployment.apiStage.invokeUrl;
export const region = REGION;

// Authentication System Outputs
export const userPoolId = authModuleResult.cognitoResources.userPool.id;  // Cognito User Pool ID
export const clientId = authModuleResult.cognitoResources.userPoolClient.id;   // Cognito Client ID

// Virtual Assistant Configuration
export const lexBotId = dalScooterLexBot.lexBotId;

// Database Table Names (for Lambda function environment variables)
// All tables follow the DalScooter-* naming convention as defined in database/dynamodb.ts
// These are the actual DynamoDB tables created by the database module
export const usersTableName = dalScooterTables.usersTable.name;                    // DalScooter-Users
export const bookingsTableName = dalScooterTables.bookingsTable.name;              // DalScooter-Bookings
export const messageLogsTableName = dalScooterTables.messageThreadsTable.name;      // DalScooter-MessageThreads
export const authSessionsTableName = dalScooterTables.authSessions.name;            // DalScooter-AuthSessions
export const bikeInventoryTableName = dalScooterTables.bikeInventoryTable.name;     // DalScooter-BikeInventory
export const feedbackTableName = dalScooterTables.feedbackTable.name;              // DalScooter-Feedback

// Message Passing System Outputs
// SNS topic and SQS queue for customer support messaging between users and franchises
export const messageTopicArn = authModuleResult.messagePassingInfra.topic.arn;
export const messageQueueUrl = authModuleResult.messagePassingInfra.queue.url;

// Notification System Outputs
// SQS queue and Lambda function for sending email notifications (registration, booking confirmations)
export const notificationQueueUrl = notificationModuleResult.queue.url;
export const SNSNotificationTopicArn = notificationModuleResult.snsDetails.userNotificationSubscription.arn;
export const sendNotificationLambdaArn = notificationModuleResult.lambdaFunction.arn;

// Lambda Function ARNs (for debugging and monitoring)
// Authentication Lambda Functions - handle the 3-factor authentication system
export const factor1LambdaArn = authModuleResult.lambdaOutputs?.factor1Lambda?.arn;        // Email/password via Cognito
export const factor2LambdaArn = authModuleResult.lambdaOutputs?.factor2Lambda?.arn;        // Security question validation
export const factor3LambdaArn = authModuleResult.lambdaOutputs?.factor3Lambda?.arn;        // Caesar cipher challenge
export const signupLambdaArn = authModuleResult.lambdaOutputs?.signupLambda?.arn;          // User registration

// Message Passing Lambda Functions - handle customer support communication
export const submitConcernLambdaArn = authModuleResult.messagePassingInfra.lambdas?.messagePublisher?.arn;     // Submit customer concerns
export const messageHandlerLambdaArn = authModuleResult.messagePassingInfra.lambdas?.messageHandler?.arn;       // Process message queue
export const franchiseResponseLambdaArn = authModuleResult.messagePassingInfra.lambdas?.franchiseResponse?.arn; // Franchise operator responses

// Legacy exports for backwards compatibility
export const messageTopic = authModuleResult.messagePassingInfra.topic.arn;
export const messageQueue = authModuleResult.messagePassingInfra.queue.arn;

// Amplify Hosting Outputs
export const frontendUrl = amplifyDeployment.appUrl;
export const amplifyAppId = amplifyDeployment.app.id;
