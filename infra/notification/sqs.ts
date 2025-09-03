import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createQueue = () => {
    const queue = new aws.sqs.Queue("queue", {
        name: "notification.fifo",
        visibilityTimeoutSeconds: 30,
        fifoQueue: true,
        contentBasedDeduplication: true,
        messageRetentionSeconds: 1209600, // 14 days
        receiveWaitTimeSeconds: 20, // Long polling
        maxMessageSize: 262144, // 256 KB
        delaySeconds: 0, // No delay
        // Fixed: Properly format policy with explicit region
        policy: JSON.stringify({
            Version: "2012-10-17",
            Statement: [
                {
                    Effect: "Allow",
                    Principal: {
                        Service: "sns.amazonaws.com",
                    },
                    Action: "SQS:SendMessage",
                    Resource: "arn:aws:sqs:us-east-1:*:notification.fifo",
                },
            ],
        }),
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "notification"
        }
    });

    return queue;
};

