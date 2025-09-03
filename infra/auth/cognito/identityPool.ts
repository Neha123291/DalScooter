import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createIdentityPool = (userPoolId: pulumi.Output<string>, userPoolClientId: pulumi.Output<string>) => {
    const identityPool = new aws.cognito.IdentityPool("identityPool", {
        identityPoolName: "LexFrontendPool",
        allowUnauthenticatedIdentities: true,
        cognitoIdentityProviders: [{
            providerName: pulumi.interpolate`cognito-idp.us-east-1.amazonaws.com/${userPoolId}`,
            clientId: userPoolClientId
        }],
    });

    const authenticatedRole = new aws.iam.Role("LexFrontendPoolAuthRole", {
        assumeRolePolicy: pulumi.jsonStringify({
            Version: "2012-10-17",
            Statement: [
                {
                    Effect: "Allow",
                    Principal: {
                        Federated: "cognito-identity.amazonaws.com"
                    },
                    Action: "sts:AssumeRoleWithWebIdentity",
                    Condition: {
                        StringEquals: {
                            "cognito-identity.amazonaws.com:aud": identityPool.id
                        },
                        "ForAnyValue:StringLike": {
                            "cognito-identity.amazonaws.com:amr": "authenticated"
                        }
                    }
                }
            ]
        }),
        managedPolicyArns: [
            aws.iam.ManagedPolicy.AmazonLexRunBotsOnly,
            aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole,
        ],
        inlinePolicies: [{
            name: "Cognito-authenticated",
            policy: pulumi.jsonStringify({
                Version: "2012-10-17",
                Statement: [
                    {
                        Effect: "Allow",
                        Action: [
                            "cognito-identity:GetCredentialsForIdentity",
                        ],
                        Resource: ["*"],
                    }
                ]
            })
        }],
    }, {
        dependsOn: [identityPool],
    });

    const unauthenticatedRole = new aws.iam.Role("LexFrontendPoolUnauthRole", {
        assumeRolePolicy: pulumi.jsonStringify({
            Version: "2012-10-17",
            Statement: [
                {
                    Effect: "Allow",
                    Principal: {
                        Federated: "cognito-identity.amazonaws.com"
                    },
                    Action: "sts:AssumeRoleWithWebIdentity",
                    Condition: {
                        StringEquals: {
                            "cognito-identity.amazonaws.com:aud": identityPool.id
                        },
                        "ForAnyValue:StringLike": {
                            "cognito-identity.amazonaws.com:amr": "unauthenticated"
                        }
                    }
                }
            ]
        }),
        managedPolicyArns: [
            aws.iam.ManagedPolicy.AmazonLexRunBotsOnly,
        ],
        inlinePolicies: [{
            name: "Cognito-unauthenticated",
            policy: pulumi.jsonStringify({
                Version: "2012-10-17",
                Statement: [
                    {
                        Effect: "Allow",
                        Action: [
                            "cognito-identity:GetCredentialsForIdentity",
                        ],
                        Resource: ["*"],
                    }
                ]
            })
        }],
    }, {
        dependsOn: [identityPool],
    });

    new aws.cognito.IdentityPoolRoleAttachment("identityPoolRolesAttachment", {
        identityPoolId: identityPool.id,
        roles: {
            authenticated: authenticatedRole.arn,
            unauthenticated: unauthenticatedRole.arn,
        },
    }, {
        dependsOn: [authenticatedRole, unauthenticatedRole, identityPool],
    });

    return identityPool;
}