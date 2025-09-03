import { createDynamoDBTable } from "../utils/dynamodb";
import * as aws from "@pulumi/aws";

interface DalScooterTables {
    usersTable: aws.dynamodb.Table,
    authSessions: aws.dynamodb.Table,
    bikeInventoryTable: aws.dynamodb.Table,
    bookingsTable: aws.dynamodb.Table,
    feedbackTable: aws.dynamodb.Table,
    messageThreadsTable: aws.dynamodb.Table,
    franchiseTable: aws.dynamodb.Table,
    feedbackPolarityTable: aws.dynamodb.Table,
    loginStatsTable: aws.dynamodb.Table
}

const tablePrefix: String = "DalScooter"  // Fixed: DalScooter not DALScooter

export const createDalScooterTables = (): DalScooterTables => {
    // Users table uses userId as primary key
    const usersTable = createDynamoDBTable({
        tableName: `${tablePrefix}-Users`,
        hashKey: "userId",
        attributes: [
            {
                name: "userId",
                type: "S",
            },
            {
                name: "email",
                type: "S",
            },
            {
                name: "userType",
                type: "S",
            },
            {
                name: "franchiseId",
                type: "S"
            }
        ],
        globalSecondaryIndexes: [
            {
                name: "EmailIndex",
                hashKey: "email",
                projectionType: "ALL",
            },
            {
                name: "UserTypeIndex",
                hashKey: "userType",
                projectionType: "ALL",
            },
            {
                name: "UserFranchiseIndex",
                hashKey: "franchiseId",
                rangeKey: "userId",
                projectionType: "ALL"
            }
        ],
    });

    const authSessions = createDynamoDBTable({
        tableName: `${tablePrefix}-AuthSessions`,
        hashKey: "sessionId",
        attributes: [
            {
                name: "sessionId",
                type: "S",
            },
            {
                name: "userId",
                type: "S",
            }
        ],
        globalSecondaryIndexes: [
            {
                name: "UserSessionIndex",
                hashKey: "userId",
                projectionType: "ALL",
            },
        ],
        ttl: {
            attributeName: "expiresAt",
            enabled: true,
        }
    });

    const bikeInventoryTable = createDynamoDBTable({
        tableName: `${tablePrefix}-BikeInventory`,
        hashKey: "bikeId",
        attributes: [
            { name: "bikeId", type: "S" },
            { name: "franchiseId", type: "S" },
        ],
        globalSecondaryIndexes: [
            {
                name: "FranchiseIndex",
                hashKey: "franchiseId",
                projectionType: "ALL",
            },
        ],
    });

    const bookingsTable = createDynamoDBTable({
        tableName: `${tablePrefix}-Bookings`,
        hashKey: "bookingId",
        attributes: [
            { name: "bookingId", type: "S" },
            { name: "userId", type: "S" },
            { name: "franchiseId", type: "S" },
        ],
        globalSecondaryIndexes: [
            {
                name: "UserBookingIndex",
                hashKey: "userId",
                projectionType: "ALL",
            },
            {
                name: "FranchiseBookingIndex",
                hashKey: "franchiseId",
                projectionType: "ALL",
            },
        ],
    });

    const feedbackTable = createDynamoDBTable({
        tableName: `${tablePrefix}-Feedback`,
        hashKey: "feedbackId", // Primary Key
        rangeKey: "timestamp", // Sort Key
        attributes: [
            { name: "feedbackId", type: "S" },
            { name: "userId", type: "S" },
            { name: "franchiseId", type: "S" },
            { name: "timestamp", type: "S"} // ISO8601 formatted string.
        ],
        globalSecondaryIndexes: [
            {
                name: "UserFeedbackIndex",
                hashKey: "userId",
                projectionType: "ALL",
            },
            {
                name: "FranchiseFeedbackIndex",
                hashKey: "franchiseId",
                rangeKey: "timestamp",
                projectionType: "ALL",
            },
        ],
    });


    const messageThreadsTable = createDynamoDBTable({
        tableName: `${tablePrefix}-MessageThreads`,
        hashKey: "messageThreadId",
        rangeKey: "timestamp",
        attributes: [
            { name: "messageThreadId", type: "S" },
            { name: "timestamp", type: "S" },
            { name: "customerId", type: "S" },
            { name: "userId", type: "S" },
        ],
        globalSecondaryIndexes: [
            {
                name: "UserMessageThreads",
                hashKey: "customerId", 
                rangeKey: "timestamp",
                projectionType: "ALL",
            },
            {
                name: "FranchiseMessageThreads",
                hashKey: "userId",
                rangeKey: "timestamp",
                projectionType: "ALL",
            }

        ],
        // Fixed TTL configuration
        ttl: {
            attributeName: "ttl",
            enabled: true,
        }
    });

    const franchiseTable = createDynamoDBTable({
        tableName: `${tablePrefix}-Franchises`,
        hashKey: "franchiseId",
        attributes: [
            { name: "franchiseId", type: "S" },
            { name: "franchiseName", type: "S" }, // Name of the franchise
            // Other attribtues like 
            // operators (list(string)), name, 
            // bikes (list(string)) => types of bikes, not bikeIds.
        ],
        globalSecondaryIndexes: [
            {
                "name": "FranchiseNameIndex",
                "hashKey": "franchiseName",
                "projectionType": "KEYS_ONLY"
            }
        ]
    });

    const feedbackPolarityTable = createDynamoDBTable({
        tableName: `${tablePrefix}-FeedbackPolarity`,
        hashKey: "franchiseId",
        rangeKey: "timestamp",
        attributes: [
            { name: "franchiseId", type: "S" },
            { name: "timestamp", type: "S"} // ISO Formatted String 2025-07-24T16:21:34.123Z
            // Other attributes that are in this table are
            // { name: "polarity", type: "S" } - If the overall feedback is +ve, -ve or neutral
            // { name: "score", type: "N" } - The confidence of the polarity
        ]
    });

    const loginStatsTable = createDynamoDBTable({
        tableName: `${tablePrefix}-LoginStats`,
        hashKey: "date", // Primary Key
        rangeKey: "time", // Sort Key
        attributes: [
            { name: "date", type: "S" }, // ISO formatted date string
            { name: "time", type: "S" }, // Hour of the day in 24-hour format
            // { name: "expiresAt", type: "N" }, // TTL attribute, in seconds since epoch
            // { name: "count", type:"N" } // Count of logins for that hour
        ],
        ttl: {
            attributeName: "expiresAt",
            enabled: true,
        }
    });

    return {
        usersTable,
        authSessions,
        bikeInventoryTable,
        bookingsTable,
        feedbackTable,
        messageThreadsTable,
        franchiseTable,
        feedbackPolarityTable,
        loginStatsTable
    };
}