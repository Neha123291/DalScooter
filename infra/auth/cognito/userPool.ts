import * as aws from "@pulumi/aws";

export function createUserPool() {
    return new aws.cognito.UserPool("dalscooter-user-pool", {
        name: "dalscooter-user-pool",
        passwordPolicy: {
            minimumLength: 8,
            requireLowercase: true,
            requireNumbers: true,
            requireSymbols: true,
            requireUppercase: true,
        },
        usernameAttributes: ["email"],
        autoVerifiedAttributes: ["email"],
        emailVerificationMessage: "Your DALScooter verification code is {####}",
        emailVerificationSubject: "DALScooter Email Verification",
        tags: {
            Environment: "dev",
            Project: "dalscooter",
        }
    });
}

export function createUserPoolClient(userPool: aws.cognito.UserPool) {
    return new aws.cognito.UserPoolClient("dalscooter-user-pool-client", {
        name: "dalscooter-client",
        userPoolId: userPool.id,
        explicitAuthFlows: [
            "ADMIN_NO_SRP_AUTH"
        ],
        generateSecret: false
    });
}

export function createCognitoResources() {
    const userPool = createUserPool();
    const userPoolClient = createUserPoolClient(userPool);
    
    return {
        userPool,
        userPoolClient
    };
}