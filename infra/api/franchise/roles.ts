import { addRolePermissions, createRole } from "../../utils";

export const createFranchiseLamndaRole = () => {
    const feedbackLambdaRole = createRole("franchiseLambdaRole", [], []);

    addRolePermissions("franchise-role-permissions", feedbackLambdaRole, [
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