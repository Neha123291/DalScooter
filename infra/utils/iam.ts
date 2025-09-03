import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

/**
 * Create IAM Role for Lambda Functions
 * 
 * This utility function creates an IAM role that can be assumed by Lambda functions
 * and automatically attaches the basic execution policy plus any additional policies.
 * 
 * @param name - The name of the IAM role
 * @param services - Array of AWS services that can assume this role
 * @param policies - Array of additional managed policy ARNs to attach
 * @returns The created IAM role
 */
export const createRole = (name: string, services: string[], policies: string[] = []) => {
    // Create the IAM role with trust policy for Lambda service
    const role = new aws.iam.Role(name, {
        name: name,
        assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({
            Service: [
                "lambda.amazonaws.com",
            ],
        }),
    });

    // Attach basic Lambda execution policy (allows CloudWatch Logs access)
    // Fixed: Use ManagedPolicy (singular) instead of ManagedPolicies (plural)
    new aws.iam.RolePolicyAttachment(`${name}-basic-execution`, {
        role: role,
        policyArn: aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole,
    });

    // Attach additional managed policies (e.g., DynamoDB access, SES access, etc.)
    policies.forEach((policy, index) => {
        new aws.iam.RolePolicyAttachment(`${name}-policy-${index}`, {
            role: role,
            policyArn: policy,
        });
    });

    return role;
};

/**
 * Add Inline Permissions to IAM Role
 * 
 * This utility function creates an inline policy with custom permissions
 * and attaches it to the specified IAM role. Used for specific permissions
 * that aren't available in AWS managed policies.
 * 
 * @param name - Base name for the inline policy
 * @param role - The IAM role to attach the policy to
 * @param policyStatements - Array of IAM policy statements
 */
export const addRolePermissions = (name: String, role: aws.iam.Role, policyStatements: aws.iam.PolicyStatement[]) => {
    // Convert policy statements to proper JSON format
    const policy = pulumi.all(policyStatements).apply(statements => JSON.stringify({
            Version: "2012-10-17",
            Statement: statements
        }));

    // Create and attach the inline policy to the role
    new aws.iam.RolePolicy(`${name}-inline-policy`, {
        role: role,
        policy: policy
    });
}