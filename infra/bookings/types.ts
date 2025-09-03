import * as aws from "@pulumi/aws";

export interface BookingTables {
    bookingsTable: aws.dynamodb.Table;
    bikeInventoryTable: aws.dynamodb.Table;
    usersTable: aws.dynamodb.Table;
}
