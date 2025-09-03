import { addRolePermissions, createRole } from "../../utils";

export const createFeedbackLambdaRole = () => {
    const feedbackLambdaRole = createRole("feedbackLambdaRole", [], []);

    addRolePermissions("feedback-role-permissions", feedbackLambdaRole, [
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
                "dynamodb:DeleteItem"
            ],
            Resource: [
                "arn:aws:dynamodb:us-east-1:290780714848:table/*"
            ]
        }
    ]);

    return feedbackLambdaRole;
}