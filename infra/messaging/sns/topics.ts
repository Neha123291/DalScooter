import * as aws from "@pulumi/aws";

export function createCustomerIssuesTopic() {
    return new aws.sns.Topic("dalscooter-customer-issues", {
        name: "dalscooter-customer-issues",
        displayName: "DALScooter Customer Issues Topic",
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "message-passing"
        }
    });
}

export function createDeadLetterTopic() {
    return new aws.sns.Topic("dalscooter-customer-issues-dlq", {
        name: "dalscooter-customer-issues-dlq",
        displayName: "DALScooter Customer Issues Dead Letter Queue",
        tags: {
            Environment: "production",
            Project: "dalscooter",
            Module: "message-passing"
        }
    });
}
