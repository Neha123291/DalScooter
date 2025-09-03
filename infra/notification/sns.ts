import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

export const createSNSTopic = (queue: aws.sqs.Queue) => {
    const userSNSTopic = new aws.sns.Topic("userNotificationTopic", {
        name: "user-notification-topic.fifo",
        displayName: "User Notification Topic",
        fifoTopic: true,
        contentBasedDeduplication: true,
    }, {
        dependsOn: [queue],
    });

    const userNotificationSubscription = new aws.sns.TopicSubscription(
        "notification-subscription",
        {
            topic: userSNSTopic.arn,
            protocol: "sqs",
            endpoint: queue.arn,
            rawMessageDelivery: true,
        }, {
        dependsOn: [queue, userSNSTopic],
    });
    return {
        userNotificationSubscription,
    };
}