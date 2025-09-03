import { addRolePermissions, createRole } from "../utils";

export const createAnalyticsLambdaRole = () => {
    const analyticsLambdaRole = createRole("analyticsLambdaRole", [], []);

    addRolePermissions("analytics-role-permissions", analyticsLambdaRole, [
        {
            "Effect": "Allow",
            'Action': [
                "dynamodb:PutItem",
                "dynamodb:UpdateItem",
                "dynamodb:Query",
                "dynamodb:Scan",
                "dynamodb:BatchGetItem",
                "dynamodb:BatchWriteItem",
                "dynamodb:GetItem",
                "dynamodb:DeleteItem",
            ],
            Resource: [
                "arn:aws:dynamodb:us-east-1:290780714848:table/*"
            ]
        }, 
        {
            "Effect": "Allow",
            'Action': [
                "secretsmanager:GetSecretValue",
                "secretsmanager:DescribeSecret",
            ],
            Resource: [
                "arn:aws:secretsmanager:us-east-1:290780714848:secret:dalscooter-google-service-account-creds-5U79xO"
            ]
        }
    ]);

    return analyticsLambdaRole;
}