import * as aws from "@pulumi/aws";

export function createFranchiseIssueQueue() {
    return new aws.sqs.Queue("dalscooter-franchise-issue-queue", {
        name: "dalscooter-franchise-issue-queue",
        visibilityTimeoutSeconds: 300, // 5 minutes
        messageRetentionSeconds: 1209600, // 14 days
        receiveWaitTimeSeconds: 20, // Long polling
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "message-passing"
        }
    });
}

export function createDeadLetterQueue() {
    return new aws.sqs.Queue("dalscooter-dlq", {
        name: "dalscooter-dlq",
        messageRetentionSeconds: 1209600, // 14 days
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "message-passing"
        }
    });
}
