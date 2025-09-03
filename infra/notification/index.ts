import { createSendNotificationLambda } from './lambda';
import { createSNSTopic } from './sns';
import { createQueue } from './sqs';
import type { NotificationModuleTables } from './type';

export const provisionNotificationModule = (config: { tables: NotificationModuleTables }) => {
    const queue = createQueue();
    const snsDetails = createSNSTopic(queue);
    const lambdaFunction = createSendNotificationLambda(queue, config);

    return {
        queue,
        snsDetails,
        lambdaFunction
    };
}