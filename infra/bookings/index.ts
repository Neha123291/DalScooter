import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createBookingLambdas } from "./lambda";
import { createBookingApiEndpoints, createBookingLambdaPermissions } from "./api";
import type { BookingTables } from "./types";

export const provisionBookingModule = (
    apiGateway: aws.apigateway.RestApi,
    tables: BookingTables,
    userNotificationSubscriptionArn: pulumi.Output<string>
) => {
    // Create booking Lambda functions using existing role if provided
    const bookingLambdas = createBookingLambdas(tables, userNotificationSubscriptionArn);
    
    // Create booking API endpoints
    const bookingApiEndpoints = createBookingApiEndpoints(apiGateway, bookingLambdas);
    
    // Create lambda permissions for booking endpoints
    const bookingPermissions = createBookingLambdaPermissions(apiGateway, bookingLambdas);
    
    return {
        bookingLambdas,
        bookingApiEndpoints: {
            bookingsResource: bookingApiEndpoints.bookingsResource,
            bookingIdResource: bookingApiEndpoints.bookingIdResource,
            methods: bookingApiEndpoints.methods,
            integrations: bookingApiEndpoints.integrations,
            optionsMethods: bookingApiEndpoints.optionsMethods,
            optionsIntegrations: bookingApiEndpoints.optionsIntegrations,
            corsResponses: bookingApiEndpoints.corsResponses
        },
        bookingPermissions
    };
}; 