import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

export function provisionAmplifyHosting(
    frontendEnvironmentVariables: { [key: string]: pulumi.Input<string> }
) {
    
    // Create IAM service role for Amplify
    const amplifyRole = new aws.iam.Role("amplify-service-role", {
        assumeRolePolicy: JSON.stringify({
            Version: "2012-10-17",
            Statement: [{
                Effect: "Allow",
                Principal: { Service: "amplify.amazonaws.com" },
                Action: "sts:AssumeRole"
            }]
        })
    });

    new aws.iam.RolePolicyAttachment("amplify-backend-deploy-policy", {
        role: amplifyRole.name,
        policyArn: "arn:aws:iam::aws:policy/AdministratorAccess-Amplify"
    });

    // Create Amplify app without repository connection
    const amplifyApp = new aws.amplify.App("dalscooter-frontend", {
        name: "dalscooter-frontend",
        
        environmentVariables: {
            NODE_ENV: pulumi.output("production"),
            ...frontendEnvironmentVariables
        },

        autoBranchCreationConfig: {
            enableAutoBuild: false
        },
        
        customRules: [{
            source: "/<*>",
            target: "/index.html",
            status: "404-200"
        }],
        
        iamServiceRoleArn: amplifyRole.arn
    });

    // Create branch for manual deployment
    const amplifyBranch = new aws.amplify.Branch("dalscooter-main-branch", {
        appId: amplifyApp.id,
        branchName: "main"
    });

    return {
        app: amplifyApp,
        branch: amplifyBranch,
        appUrl: pulumi.interpolate`https://${amplifyBranch.branchName}.${amplifyApp.defaultDomain}`
    };
}
