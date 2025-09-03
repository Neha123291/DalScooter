import * as aws from "@pulumi/aws";

export const lexRole = new aws.iam.Role("lexRole", {
    name: "lexRole",
    assumeRolePolicy: JSON.stringify({
        Version: "2012-10-17",
        Statement: [{
            Action: "sts:AssumeRole",
            Effect: "Allow",
            Sid: "",
            Principal: {
                Service: "lexv2.amazonaws.com",
            },
        }],
    }),
    tags: {
        created_by: "aws",
    },
});