import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

type TableAttributeType = "S" | "N" | "B"; // String, Number, Binary
type StreamViewType = "NEW_IMAGE" | "OLD_IMAGE" | "NEW_AND_OLD_IMAGES" | "KEYS_ONLY";
type GlobalSecondaryIndex = {
    name: string;
    hashKey: string;
    rangeKey?: string;
    projectionType: "ALL" | "KEYS_ONLY" | "INCLUDE";
    nonKeyAttributes?: string[];
};

export function createDynamoDBTable(config: {
    tableName: string;
    attributes: { name: string; type: TableAttributeType }[];
    hashKey: string;
    rangeKey?: string;
    streamEnabled?: boolean;
    streamViewType?: StreamViewType;
    ttl?: { attributeName: string; enabled: boolean };
    globalSecondaryIndexes?: GlobalSecondaryIndex[];
}) {
    const {
        tableName,
        attributes,
        hashKey,
        rangeKey,
        streamEnabled = false,
        streamViewType = "NEW_AND_OLD_IMAGES",
        globalSecondaryIndexes = [],
        ttl = undefined
    } = config;

    // Build table configuration
    const tableConfig: aws.dynamodb.TableArgs = {
        name: tableName,
        attributes: attributes,
        hashKey: hashKey,
        rangeKey: rangeKey,
        billingMode: "PAY_PER_REQUEST",
        streamEnabled: streamEnabled,
        streamViewType: streamViewType,
        globalSecondaryIndexes: globalSecondaryIndexes.length > 0 ? globalSecondaryIndexes : undefined,
        tags: {
            Project: "DalScooter",
            CreatedBy: "Pulumi",
        },
    };

    // Only add TTL if it's properly configured
    if (ttl && ttl.attributeName && ttl.enabled !== undefined) {
        tableConfig.ttl = ttl;
    }

    const dynamoTable = new aws.dynamodb.Table(tableName, tableConfig);

    return dynamoTable;
}