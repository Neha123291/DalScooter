import * as aws from "@pulumi/aws";

export interface NotificationModuleTables {
    bookingsTable: aws.dynamodb.Table;
    bikeInventoryTable: aws.dynamodb.Table;
}