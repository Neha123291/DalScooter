import * as aws from "@pulumi/aws";

export interface ApiEndpoints {
    bookingsResource?: aws.apigateway.Resource;
    bookingIdResource?: aws.apigateway.Resource;
    methods: Record<string, aws.apigateway.Method>;
    integrations: Record<string, aws.apigateway.Integration>;
    optionsMethods: Record<string, aws.apigateway.Method>;
    optionsIntegrations: Record<string, aws.apigateway.Integration>;
    corsResponses: aws.apigateway.IntegrationResponse[];
    healthEndpoint?: any;
}

export function deployCompleteApi(
    apiGateway: aws.apigateway.RestApi,
    allEndpoints: ApiEndpoints[]
) {
    // Combine all dependencies from all modules
    const allDependencies: any[] = [];
    
    allEndpoints.forEach(endpoints => {
        // Add resources to dependencies
        if (endpoints.bookingsResource) {
            allDependencies.push(endpoints.bookingsResource);
        }
        if (endpoints.bookingIdResource) {
            allDependencies.push(endpoints.bookingIdResource);
        }
        
        allDependencies.push(
            ...Object.values(endpoints.methods),
            ...Object.values(endpoints.integrations),
            ...Object.values(endpoints.optionsMethods),
            ...Object.values(endpoints.optionsIntegrations),
            ...endpoints.corsResponses
        );
        
        if (endpoints.healthEndpoint) {
            allDependencies.push(...Object.values(endpoints.healthEndpoint));
        }
    });

    // Create a timestamp-based description to force redeployment when needed
    const timestamp = new Date().toISOString();
    
    const deployment = new aws.apigateway.Deployment("api-deployment", {
        restApi: apiGateway.id,
        description: `DalScooter Complete API Deployment - ${timestamp}`
    }, {
        dependsOn: allDependencies,
        // Ensure deployment is replaced when dependencies change
        replaceOnChanges: ["*"]
    });

const apiStage = new aws.apigateway.Stage("api-stage", {
        restApi: apiGateway.id,
        deployment: deployment.id,
        stageName: "dev",
        xrayTracingEnabled: false,
        cacheClusterEnabled: false
    });

    return { deployment, apiStage };
}
