import * as aws from "@pulumi/aws";

export const createAnalyticsEventRule = () => {
    return new aws.cloudwatch.EventRule("analytics-event-rule", {
        name: "analytics-event-rule",
        scheduleExpression: "cron(0 1 * * ? *)"
    });1
};

export const allowEventBridgeInvoke = (
    rule: aws.cloudwatch.EventRule,
    lambdaFunction: aws.lambda.Function
) => {
    return lambdaFunction.name.apply(name => 
        new aws.lambda.Permission(`event-bridge-invoke-${name}`, {
            action: "lambda:InvokeFunction",
            function: lambdaFunction.name,
            principal: "events.amazonaws.com",
            sourceArn: rule.arn,
        })
    );
}

export const createAnalyticsEventTarget = (
    rule: aws.cloudwatch.EventRule, 
    lambda: aws.lambda.Function
) => {
    return lambda.name.apply(name => 
        new aws.cloudwatch.EventTarget(
        `analytics-event-target-${name}`, {
            rule: rule.name,
            arn: lambda.arn,
        })
    );
}