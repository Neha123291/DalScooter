import * as aws from "@pulumi/aws";
import { createSignupLambda } from "./signupLambda";
import { createFactor1Lambda } from "./factor1Lambda";
import { createFactor2Lambda } from "./factor2Lambda";
import { createFactor3Lambda } from "./factor3Lambda";

export function createAuthLambdas(
    role: aws.iam.Role, 
    userPool: aws.cognito.UserPool, 
    userPoolClient: aws.cognito.UserPoolClient,
    notificationsTopic: aws.sns.Topic, 
    usersTable: aws.dynamodb.Table,
    sessionsTable: aws.dynamodb.Table
) {
    const signupLambda = createSignupLambda(role, userPool, notificationsTopic, usersTable);

    const factor1Lambda = createFactor1Lambda(role, userPool, userPoolClient, notificationsTopic, usersTable, sessionsTable);

    const factor2Lambda = createFactor2Lambda(role, usersTable, sessionsTable);

    const factor3Lambda = createFactor3Lambda(role, notificationsTopic, sessionsTable);

    return {
        signupLambda,
        factor1Lambda,
        factor2Lambda,
        factor3Lambda
    }
}