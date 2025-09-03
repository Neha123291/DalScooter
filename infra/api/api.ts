import * as aws from "@pulumi/aws";
import { createGetFeedbackEndpoint, createPutFeedbackEndpoint } from "./feedback/api";
import { configureFeedbackAPI } from "./feedback/feedback-config";
import { configureFranchiseAPI } from "./franchise/franchise-config";

export function createApiGateway() {
    return new aws.apigateway.RestApi(
        "DalScooterAPI", {
            name: "DalScooterAPI",
            description: "REST API for DalScooter Project",
            tags: {
                Project: "DalScooter"
            }
        }
    );
}

export function configureAPIEndpoints(apiGateway: aws.apigateway.RestApi) {

    configureFeedbackAPI(apiGateway);

    configureFranchiseAPI(apiGateway)

}